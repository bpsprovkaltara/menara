import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaPetugasLayananStore } from "@/infrastructure/database/repositories/PrismaPetugasLayananStore";
import { TetapkanPetugasLayanan } from "@/core/use-cases/layanan/TetapkanPetugasLayanan";
import { AkhiriPetugasLayanan } from "@/core/use-cases/layanan/AkhiriPetugasLayanan";
import { ConflictError } from "@/core/errors/domain-error";

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describeRunIf(databaseUrlUji)("PrismaPetugasLayananStore (DB uji)", () => {
  let prisma: PrismaClient;
  let store: PrismaPetugasLayananStore;
  const marker = `uji-pl-${randomUUID()}`;
  const unit = randomUUID();
  const unitLain = randomUUID();
  const jabatan = randomUUID();
  const aktor = randomUUID();
  const pegawai = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaPetugasLayananStore(prisma);
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PELAKSANA" } });
    await prisma.unitKerja.createMany({ data: [
      { id: unit, code: marker, name: "Satker sintetis", jenisSatker: "KABUPATEN" },
      { id: unitLain, code: `${marker}-b`, name: "Satker lain", jenisSatker: "KOTA" },
    ] });
    await prisma.user.create({ data: { id: aktor, email: `${marker}@example.test`, password: "x", name: "Admin sintetis" } });
    for (const [i, id] of pegawai.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: i === 2 ? unitLain : unit, nip: `${marker}-${i}`, email: `${marker}-${i}@example.test`,
        namaLengkap: `Pegawai sintetis ${i}`, jabatan: "Pelaksana", jabatanId: jabatan,
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: d("2020-01-01"),
        status: i === 1 ? "NON_AKTIF" : "AKTIF",
      } });
    }
  });
  afterAll(async () => {
    try {
      const baris = await prisma.petugasLayanan.findMany({ where: { satkerId: { in: [unit, unitLain] } }, select: { id: true } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: baris.map((b) => b.id) } } });
      await prisma.petugasLayanan.deleteMany({ where: { satkerId: { in: [unit, unitLain] } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
      await prisma.user.deleteMany({ where: { id: aktor } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: [unit, unitLain] } } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });

  it("menetapkan, mencatat penetap, dan menulis audit CREATE dalam satu langkah", async () => {
    const r = await new TetapkanPetugasLayanan(store).execute({
      satkerId: unit, pegawaiId: pegawai[0]!, tanggalMulai: d("2026-01-01"), tanggalSelesai: d("2026-03-01"), actorId: aktor,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({ satkerNama: "Satker sintetis", pegawaiNama: "Pegawai sintetis 0", ditetapkanOlehNama: "Admin sintetis" });
    const audit = await prisma.auditLog.findMany({ where: { entity: "petugas_layanan", entityId: r.value.id } });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ action: "CREATE", actorId: aktor });
  });

  it("menolak masa bertumpuk, menerima masa yang bersambung, dan menolak penetapan serempak ganda", async () => {
    const tetapkan = (mulai: string, selesai: string | null) =>
      store.tetapkanDenganAudit({ satkerId: unit, pegawaiId: pegawai[0]!, tanggalMulai: d(mulai), tanggalSelesai: selesai ? d(selesai) : null, actorId: aktor });
    await expect(tetapkan("2026-02-01", null)).rejects.toBeInstanceOf(ConflictError);
    await expect(tetapkan("2025-12-01", "2026-01-02")).rejects.toBeInstanceOf(ConflictError);
    // Bersambung tepat di tanggal selesai lama (eksklusif) diterima.
    const sambung = await tetapkan("2026-03-01", "2026-04-01");
    expect(sambung.tanggalMulai).toEqual(d("2026-03-01"));
    // Serempak: tepat satu yang menang.
    const hasil = await Promise.allSettled([tetapkan("2027-01-01", null), tetapkan("2027-06-01", null)]);
    expect(hasil.filter((h) => h.status === "fulfilled")).toHaveLength(1);
    expect(hasil.filter((h) => h.status === "rejected")).toHaveLength(1);
  });

  it("pegawai yang sama boleh menjadi petugas di satker berbeda pada masa yang sama", async () => {
    const r = await store.tetapkanDenganAudit({ satkerId: unitLain, pegawaiId: pegawai[2]!, tanggalMulai: d("2026-01-01"), tanggalSelesai: null, actorId: aktor });
    expect(r.satkerId).toBe(unitLain);
  });

  it("use case menolak pegawai nonaktif dan pegawai dari satker lain tanpa menulis apa pun", async () => {
    const sebelum = await prisma.petugasLayanan.count();
    const uc = new TetapkanPetugasLayanan(store);
    const nonaktif = await uc.execute({ satkerId: unit, pegawaiId: pegawai[1]!, tanggalMulai: d("2026-01-01"), tanggalSelesai: null, actorId: aktor });
    const lain = await uc.execute({ satkerId: unit, pegawaiId: pegawai[2]!, tanggalMulai: d("2026-01-01"), tanggalSelesai: null, actorId: aktor });
    expect(nonaktif.ok).toBe(false);
    expect(lain.ok).toBe(false);
    expect(await prisma.petugasLayanan.count()).toBe(sebelum);
  });

  it("mengakhiri menyimpan barisnya, menulis audit UPDATE, dan menolak pengakhiran kedua", async () => {
    const baru = await store.tetapkanDenganAudit({ satkerId: unit, pegawaiId: pegawai[3]!, tanggalMulai: d("2028-01-01"), tanggalSelesai: null, actorId: aktor });
    const uc = new AkhiriPetugasLayanan(store);
    const r = await uc.execute({ id: baru.id, tanggalSelesai: d("2028-05-01"), actorId: aktor });
    expect(r.ok).toBe(true);
    const tersimpan = await store.findById(baru.id);
    expect(tersimpan?.tanggalSelesai).toEqual(d("2028-05-01"));
    const audit = await prisma.auditLog.findMany({ where: { entityId: baru.id, action: "UPDATE" } });
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actorId: aktor });
    const lagi = await uc.execute({ id: baru.id, tanggalSelesai: d("2028-06-01"), actorId: aktor });
    expect(lagi.ok).toBe(false);
  });

  it("listOpsi hanya memuat satker dan pegawai aktif satker itu", async () => {
    const opsi = await store.listOpsi();
    expect(opsi.satker.map((s) => s.id)).toEqual(expect.arrayContaining([unit, unitLain]));
    const id = opsi.pegawai.map((p) => p.id);
    expect(id).not.toContain(pegawai[1]!); // nonaktif
    expect(opsi.pegawai.find((p) => p.id === pegawai[0])?.satkerId).toBe(unit);
  });

  it("menolak unit tanpa jenis satker (Bagian/Subbagian)", async () => {
    const bagian = randomUUID();
    await prisma.unitKerja.create({ data: { id: bagian, code: `${marker}-c`, name: "Bagian Umum" } });
    try {
      expect(await store.findSatkerAktif(bagian)).toBeNull();
    } finally { await prisma.unitKerja.delete({ where: { id: bagian } }); }
  });

  it("list mengembalikan baris berlaku dan berakhir", async () => {
    const semua = await store.list();
    const milikku = semua.filter((b) => b.satkerId === unit);
    expect(milikku.some((b) => b.tanggalSelesai === null)).toBe(true);
    expect(milikku.some((b) => b.tanggalSelesai !== null)).toBe(true);
  });
});
