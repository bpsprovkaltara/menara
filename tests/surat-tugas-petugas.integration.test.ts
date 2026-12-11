/**
 * Integration: petugas menyunting, mengunci, membuka kunci, dan mengunduh naskah surat tugas
 * dengan adapter Prisma sungguhan di DB uji worktree (spec surat tugas §8.2–8.4).
 */

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import PizZip from "pizzip";
import { describeRunIf } from "./helpers/bun-compat";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import type { IsianPetugas } from "@/core/services/surat-tugas";
import { BukaKunciSuratTugas } from "@/core/use-cases/layanan/BukaKunciSuratTugas";
import { BuatTiket } from "@/core/use-cases/layanan/BuatTiket";
import { GetTiket } from "@/core/use-cases/layanan/GetTiket";
import { SiapkanSuratTugas } from "@/core/use-cases/layanan/SiapkanSuratTugas";
import { SuntingSuratTugasPetugas } from "@/core/use-cases/layanan/SuntingSuratTugasPetugas";
import { UbahStatusTiket } from "@/core/use-cases/layanan/UbahStatusTiket";
import { UbahSuratTugas } from "@/core/use-cases/layanan/UbahSuratTugas";
import { UnduhNaskahSuratTugas } from "@/core/use-cases/layanan/UnduhNaskahSuratTugas";
import { PrismaGerbangLayananQuery } from "@/infrastructure/database/repositories/PrismaGerbangLayananQuery";
import { PrismaPembacaTiketQuery } from "@/infrastructure/database/repositories/PrismaPembacaTiketQuery";
import { PrismaTiketStore } from "@/infrastructure/database/repositories/PrismaTiketStore";
import { DocxtemplaterSuratTugasRenderer } from "@/infrastructure/naskah/DocxtemplaterSuratTugasRenderer";
import { safeTestDatabaseUrl } from "./helpers/menara-test-db";
import { isianSurat } from "./helpers/surat-tugas-fixture";

const databaseUrl = safeTestDatabaseUrl();

describeRunIf(databaseUrl)("naskah surat tugas oleh petugas (DB uji)", () => {
  let prisma: PrismaClient;
  let deps: { tiket: PrismaTiketStore; pembaca: PrismaPembacaTiketQuery; gerbang: PrismaGerbangLayananQuery };

  const uji = `np-${randomUUID()}`;
  const satker = randomUUID();
  const peg = {
    pemohon: randomUUID(),
    petugas: randomUUID(),
    ditugaskan: randomUUID(),
    kepala: randomUUID(),
    plh: randomUUID(),
  };
  const user = { pemohon: randomUUID(), petugas: randomUUID() };

  beforeAll(async () => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    deps = {
      tiket: new PrismaTiketStore(prisma),
      pembaca: new PrismaPembacaTiketQuery(prisma),
      gerbang: new PrismaGerbangLayananQuery(prisma),
    };
    await prisma.unitKerja.create({
      data: {
        id: satker,
        code: uji.slice(0, 20),
        name: "BPS Kabupaten Sintetis",
        jenisSatker: "KABUPATEN",
        kotaPenetapan: "Kota Sintetis",
      },
    });
    await prisma.pegawai.createMany({
      data: Object.entries(peg).map(([nama, id]) => ({
        id,
        unitKerjaId: satker,
        nip: id.replace(/\D/g, "").padEnd(18, "0").slice(0, 18),
        namaLengkap: `${nama} sintetis`,
        email: `${id}@uji.invalid`,
        jabatan: "Pelaksana",
        jenisJabatan: "PELAKSANA" as const,
        golongan: "III/a",
        status: "AKTIF" as const,
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      })),
    });
    await prisma.unitKerja.update({ where: { id: satker }, data: { kepalaId: peg.kepala } });
    for (const [nama, id] of Object.entries(user)) {
      await prisma.user.create({
        data: { id, email: `${id}@uji.invalid`, password: "x", name: nama, pegawaiId: peg[nama as keyof typeof user] },
      });
    }
    await prisma.petugasLayanan.create({
      data: { satkerId: satker, pegawaiId: peg.petugas, tanggalMulai: new Date(Date.UTC(2020, 0, 1)) },
    });
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  /** Tiket surat tugas DIPROSES dengan satu pegawai dan satu mitra. */
  const diproses = async () => {
    const buat = await new BuatTiket(deps).execute({
      userId: user.pemohon,
      laci: "PERMINTAAN",
      jenisPermintaan: "SURAT_TUGAS",
      uraian: null,
      kirimKeProvinsi: false,
      suratTugas: isianSurat({
        penerima: [
          { jenis: "PEGAWAI", pegawaiId: peg.ditugaskan },
          { jenis: "MITRA", nama: "Mitra Sintetis", posisi: "Pencacah", sobatId: "7301" },
        ],
      }),
    });
    if (!buat.ok) throw buat.error;
    const id = buat.value.id;
    const proses = await new UbahStatusTiket(deps).execute({ userId: user.petugas, tiketId: id, ke: "DIPROSES" });
    if (!proses.ok) throw proses.error;
    return id;
  };

  const isian = (ubah: Partial<IsianPetugas> = {}): IsianPetugas => ({
    ...isianSurat({
      penerima: [
        { jenis: "PEGAWAI", pegawaiId: peg.ditugaskan },
        { jenis: "MITRA", nama: "Mitra Sintetis", posisi: "Pencacah", sobatId: "7301" },
      ],
    }),
    menimbang: "menimbang sintetis",
    mengingat: ["dasar sintetis"],
    nomor: "B-777/SINTETIS/2026",
    tanggalSurat: "2026-12-10",
    penandatanganPegawaiId: null,
    penandatanganSebutan: null,
    ...ubah,
  });
  const sunting = (tiketId: string, i = isian()) =>
    new SuntingSuratTugasPetugas(deps).execute({ userId: user.petugas, tiketId, isian: i });
  const kunci = (tiketId: string) => new SiapkanSuratTugas(deps).execute({ userId: user.petugas, tiketId });
  const buka = (tiketId: string) => new BukaKunciSuratTugas(deps).execute({ userId: user.petugas, tiketId });
  const muat = async (tiketId: string) => (await deps.tiket.muatSuratTugas(tiketId))!;

  it("pemohon tidak dapat menyunting setelah DIPROSES; petugas menyimpan sisi naskah", async () => {
    const id = await diproses();
    const pemohon = await new UbahSuratTugas(deps).execute({ userId: user.pemohon, tiketId: id, suratTugas: isianSurat() });
    expect(pemohon.ok).toBe(false);

    expect((await sunting(id)).ok).toBe(true);
    const surat = await muat(id);
    expect(surat).toMatchObject({
      nomor: "B-777/SINTETIS/2026",
      tanggalSurat: "2026-12-10",
      menimbang: "menimbang sintetis",
      mengingat: ["dasar sintetis"],
      siapTtdPada: null,
    });
  });

  it("kunci membaca ulang pegawai, membekukan penandatangan, mencatat nomor; sunting setelah itu ditolak", async () => {
    const id = await diproses();
    expect((await sunting(id)).ok).toBe(true);
    // Data pegawai berubah setelah permintaan dibuat.
    await prisma.pegawai.update({
      where: { id: peg.ditugaskan },
      data: { golongan: "IV/a", namaLengkap: "ditugaskan berganti" },
    });

    expect((await kunci(id)).ok).toBe(true);
    const surat = await muat(id);
    expect(surat.siapTtdPada).not.toBeNull();
    expect(surat.penandatanganNama).toBe("kepala sintetis");
    expect(surat.penandatanganPegawaiId).toBe(peg.kepala);
    expect(surat.penerima[0]).toMatchObject({ nama: "ditugaskan berganti", golongan: "IV/a", jabatan: "Pelaksana BPS Kabupaten Sintetis" });
    expect(surat.penerima[1]).toMatchObject({ jenis: "MITRA", nama: "Mitra Sintetis", nomorInduk: "7301" });

    const utas = (await deps.tiket.muatUtas(id)).map((e) => e.isi);
    expect(utas.at(-1)).toBe("Naskah siap ditandatangani. Nomor: B-777/SINTETIS/2026.");
    const audit = await prisma.auditLog.findMany({ where: { entity: "tiket", entityId: id } });
    expect(JSON.stringify(audit)).not.toContain("B-777");
    expect(JSON.stringify(audit)).not.toContain("sintetis");

    // Kepala berganti setelah dikunci: nama beku tidak ikut berubah.
    await prisma.pegawai.update({ where: { id: peg.kepala }, data: { namaLengkap: "kepala berganti" } });
    expect((await muat(id)).penandatanganNama).toBe("kepala sintetis");

    const lagi = await sunting(id);
    expect(lagi.ok).toBe(false);
    expect((await kunci(id)).ok).toBe(false);
    await prisma.pegawai.update({ where: { id: peg.kepala }, data: { namaLengkap: "kepala sintetis" } });
    await prisma.pegawai.update({ where: { id: peg.ditugaskan }, data: { golongan: "III/a", namaLengkap: "ditugaskan sintetis" } });
  });

  it("buka kunci mengosongkan kunci dan nama beku, menambah entri, dan mengizinkan Plh.", async () => {
    const id = await diproses();
    expect((await sunting(id)).ok).toBe(true);
    expect((await kunci(id)).ok).toBe(true);
    expect((await buka(id)).ok).toBe(true);
    expect(await muat(id)).toMatchObject({ siapTtdPada: null, penandatanganNama: null });
    expect((await deps.tiket.muatUtas(id)).at(-1)?.isi).toBe("Naskah dibuka kembali untuk perbaikan");
    expect((await buka(id)).ok).toBe(false);

    expect((await sunting(id, isian({ penandatanganPegawaiId: peg.plh, penandatanganSebutan: "Plh." }))).ok).toBe(true);
    expect((await kunci(id)).ok).toBe(true);
    expect(await muat(id)).toMatchObject({ penandatanganNama: "plh sintetis", penandatanganSebutan: "Plh." });
    expect(await prisma.auditLog.count({ where: { entity: "tiket", entityId: id, action: "UPDATE" } })).toBeGreaterThanOrEqual(5);
  });

  it("kunci batal tanpa menulis apa pun bila daftar penerima atau nomor sudah berubah sejak dibaca", async () => {
    const id = await diproses();
    expect((await sunting(id)).ok).toBe(true);
    const surat = await muat(id);
    const entriAwal = (await deps.tiket.muatUtas(id)).length;
    const data = (ubah: Partial<Parameters<typeof deps.tiket.kunciSuratTugas>[0]> = {}) => ({
      tiketId: id,
      penulisPegawaiId: peg.petugas,
      penerima: surat.penerima.map((p) => ({ ...p, nama: "dibekukan basi" })),
      nomorDibaca: surat.nomor,
      tanggalSuratDibaca: surat.tanggalSurat,
      penandatanganPegawaiId: peg.kepala,
      penandatanganSebutan: null,
      penandatanganNama: "kepala sintetis",
      entri: "entri basi",
      pada: new Date(),
      audit: { actorUserId: user.petugas, action: "UPDATE" as const, before: {}, after: {} },
      ...ubah,
    });

    // Baris pegawai di daftar bukan orang yang sama dengan baris di DB (sunting menyela).
    const orangLain = data({
      penerima: surat.penerima.map((p) => (p.jenis === "PEGAWAI" ? { ...p, pegawaiId: peg.plh } : p)),
    });
    expect(await deps.tiket.kunciSuratTugas(orangLain)).toBe(false);
    // Nomor yang dibaca tidak lagi sama dengan nomor tersimpan.
    expect(await deps.tiket.kunciSuratTugas(data({ nomorDibaca: "B-LAMA/2026" }))).toBe(false);

    const sesudah = await muat(id);
    expect(sesudah.siapTtdPada).toBeNull();
    expect(sesudah.penerima).toEqual(surat.penerima);
    expect((await deps.tiket.muatUtas(id)).length).toBe(entriAwal);
  });

  it("syarat kunci: nomor, tanggal surat, kota penetapan; dua kunci serentak hanya satu berhasil", async () => {
    const tanpa = await diproses();
    expect((await kunci(tanpa)).ok).toBe(false);
    expect((await muat(tanpa)).siapTtdPada).toBeNull();

    const id = await diproses();
    expect((await sunting(id)).ok).toBe(true);
    await prisma.unitKerja.update({ where: { id: satker }, data: { kotaPenetapan: null } });
    const kosong = await kunci(id);
    expect(!kosong.ok && kosong.error.details).toEqual({ alasan: "KOTA_PENETAPAN_KOSONG" });
    await prisma.unitKerja.update({ where: { id: satker }, data: { kotaPenetapan: "Kota Sintetis" } });

    const hasil = await Promise.all([kunci(id), kunci(id)]);
    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    const pesan = (await deps.tiket.muatUtas(id)).filter((e) => e.isi?.startsWith("Naskah siap"));
    expect(pesan).toHaveLength(1);
  });

  it("unduh DOCX: hanya petugas, memuat nomor dan penandatangan beku; pemohon 404", async () => {
    const id = await diproses();
    expect((await sunting(id)).ok).toBe(true);
    expect((await kunci(id)).ok).toBe(true);
    const unduh = (userId: string) =>
      new UnduhNaskahSuratTugas(deps, new DocxtemplaterSuratTugasRenderer()).execute({ userId, tiketId: id });

    const petugas = await unduh(user.petugas);
    expect(petugas.ok).toBe(true);
    if (!petugas.ok) return;
    expect(petugas.value.namaTampil).toBe(`surat-tugas-${id.slice(0, 8)}.docx`);
    const xml = new PizZip(petugas.value.isi).file("word/document.xml")!.asText();
    expect(xml).toContain("B-777/SINTETIS/2026");
    expect(xml).toContain("kepala sintetis");
    expect(xml).toContain("Kota Sintetis, 10 Desember 2026");

    const pemohon = await unduh(user.pemohon);
    expect(!pemohon.ok && pemohon.error.message).toBe("Tiket tidak ditemukan");

    const detail = await new GetTiket(deps).execute({ userId: user.pemohon, tiketId: id });
    expect(detail.ok && detail.value.suratTugas?.nomor).toBeNull();
  });
});
