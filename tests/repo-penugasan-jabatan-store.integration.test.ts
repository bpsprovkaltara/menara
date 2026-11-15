import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaPenugasanJabatanStore } from "@/infrastructure/database/repositories/PrismaPenugasanJabatanStore";

describeRunIf(databaseUrlUji)("PrismaPenugasanJabatanStore (DB uji)", () => {
  let prisma: PrismaClient;
  const marker = `uji-a-${randomUUID()}`;
  const unit = randomUUID();
  const unitHapus = randomUUID();
  const jabatan = randomUUID();
  const pegawai = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const formasi = randomUUID();
  const formasiHapus = randomUUID();
  const mulai = new Date("2025-01-01T00:00:00Z");
  const selesai = new Date("2025-12-31T00:00:00Z");
  let store: PrismaPenugasanJabatanStore;
  const aktifId = randomUUID();
  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaPenugasanJabatanStore(prisma);
    await prisma.jabatan.create({ data: { id: jabatan, nama: marker, rumpun: marker, jenisJabatan: "PELAKSANA", pimpinanUnit: true } });
    await prisma.unitKerja.createMany({ data: [
      { id: unit, code: marker, name: "Satker sintetis", jabatanKepalaId: jabatan },
      { id: unitHapus, code: `${marker}-hapus`, name: "Satker dihapus", deletedAt: mulai },
    ] });
    for (const [i, id] of pegawai.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unit, nip: `${marker}-${i}`, email: `${marker}-${i}@example.test`,
        namaLengkap: `Pegawai sintetis ${i}`, jabatan: "Pelaksana", jabatanId: jabatan,
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: mulai,
        status: i === 1 ? "NON_AKTIF" : "AKTIF", deletedAt: i === 2 ? mulai : null,
      } });
    }
    await prisma.formasiJabatan.createMany({ data: [
      { id: formasi, satkerId: unit, jabatanId: jabatan },
      { id: formasiHapus, satkerId: unit, jabatanId: jabatan, deletedAt: mulai },
    ] });
    await prisma.penugasanJabatan.createMany({ data: [
      { id: aktifId, pegawaiId: pegawai[0]!, formasiJabatanId: formasi, statusPengisian: "DEFINITIF", tglMulai: mulai },
      { pegawaiId: pegawai[0]!, formasiJabatanId: formasiHapus, statusPengisian: "PLT", tglMulai: mulai, tglSelesai: selesai },
    ] });
  });
  afterAll(async () => {
    try {
      
      await prisma.auditLog.deleteMany({ where: { entityId: { in: [unit, unitHapus] } } });
      await prisma.unitKerja.updateMany({ where: { id: { in: [unit, unitHapus] } }, data: { kepalaId: null } });
      await prisma.penugasanJabatan.deleteMany({ where: { pegawaiId: { in: pegawai } } });
      await prisma.formasiJabatan.deleteMany({ where: { id: { in: [formasi, formasiHapus] } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: [unit, unitHapus] } } });
      await prisma.jabatan.deleteMany({ where: { id: jabatan } });
    } finally { await prisma.$disconnect(); }
  });
  it("pembacaan transaksi membatasi id, soft delete dan penugasan aktif serta memetakan katalog", async () => {
    const hasil = await store.withSerializableTx(async (tx) => ({
      pegawai: await tx.findPegawaiUntukPenempatan([pegawai[0]!, pegawai[1]!, pegawai[2]!, randomUUID()]),
      formasi: await tx.findFormasiUntukPenempatan([formasi, formasiHapus, randomUUID()]),
      kosong: await tx.findPegawaiUntukPenempatan([]),
      formasiKosong: await tx.findFormasiUntukPenempatan([]),
    }));
    expect(hasil.pegawai.sort((a, b) => a.id.localeCompare(b.id))).toEqual([
      { id: pegawai[0]!, namaLengkap: "Pegawai sintetis 0", unitKerjaId: unit, status: "AKTIF" as const, penugasanAktifIds: [aktifId] },
      { id: pegawai[1]!, namaLengkap: "Pegawai sintetis 1", unitKerjaId: unit, status: "NON_AKTIF" as const, penugasanAktifIds: [] },
    ].sort((a, b) => a.id.localeCompare(b.id)));
    expect(hasil.formasi).toEqual([{ id: formasi, satkerId: unit, jabatanNama: marker }]);
    expect(hasil.kosong).toEqual([]);
    expect(hasil.formasiKosong).toEqual([]);
  });
  it("createPenugasan terbaca dalam transaksi dan commit membawa nilai balik callback", async () => {
    const hasil = await store.withSerializableTx(async (tx) => {
      await tx.createPenugasan({ pegawaiId: pegawai[1]!, formasiJabatanId: formasi, statusPengisian: "PLT", tglMulai: mulai });
      const rows = await tx.findPegawaiUntukPenempatan([pegawai[1]!]);
      expect(rows[0]?.penugasanAktifIds).toHaveLength(1);
      return "tersimpan";
    });
    expect(hasil).toBe("tersimpan");
    expect(await prisma.penugasanJabatan.findFirst({ where: { pegawaiId: pegawai[1] } })).toEqual(expect.objectContaining({ formasiJabatanId: formasi, statusPengisian: "PLT", tglMulai: mulai, tglSelesai: null }));
  });
  it("error callback membatalkan seluruh penulisan sebelumnya", async () => {
    await expect(store.withSerializableTx(async (tx) => {
      await tx.createPenugasan({ pegawaiId: pegawai[3]!, formasiJabatanId: formasi, statusPengisian: "PENUGASAN", tglMulai: null });
      throw new Error("Batalkan uji");
    })).rejects.toThrow("Batalkan uji");
    expect(await prisma.penugasanJabatan.count({ where: { pegawaiId: pegawai[3] } })).toBe(0);
  });
  it.each([false, true])("Serializable menolak write skew dengan gerbang commit: %s", async (tahanCommit) => {
    // Dua pegawai berbeda menghindari unique per pegawai; hanya SSI yang menahan write skew ini.
    await prisma.penugasanJabatan.deleteMany({ where: { pegawaiId: { in: [pegawai[1]!, pegawai[3]!] } } });
    let tiba = 0;
    let lepas!: () => void;
    const gerbang = new Promise<void>((resolve) => { lepas = resolve; });
    let menulis = 0;
    let lepasCommit!: () => void;
    const gerbangCommit = new Promise<void>((resolve) => { lepasCommit = resolve; });
    const jalankan = (id: string) => store.withSerializableTx(async (tx) => {
      const rows = await tx.findPegawaiUntukPenempatan([pegawai[1]!, pegawai[3]!]);
      expect(rows.every((r) => r.penugasanAktifIds.length === 0)).toBe(true);
      if (++tiba === 2) lepas();
      await gerbang;
      try {
        await tx.createPenugasan({ pegawaiId: id, formasiJabatanId: formasi, statusPengisian: "DEFINITIF", tglMulai: null });
      } finally {
        if (++menulis === 2) lepasCommit();
      }
      if (tahanCommit) await gerbangCommit;
    });
    const hasil = await Promise.allSettled([jalankan(pegawai[1]!), jalankan(pegawai[3]!)]);
    expect(hasil.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const gagal = hasil.find((r) => r.status === "rejected");
    // Konflik query dipetakan Prisma ke P2034; konflik COMMIT dapat keluar
    // langsung dari adapter pg. Keduanya harus konflik transaksi nyata,
    // bukan sekadar sembarang rejection yang kebetulan menyisakan satu baris.
    const error = gagal?.reason;
    expect(error?.code === "P2034" || (
      error?.name === "DriverAdapterError" && error?.cause?.kind === "TransactionWriteConflict"
    )).toBe(true);
    expect(await prisma.penugasanJabatan.count({ where: { pegawaiId: { in: [pegawai[1]!, pegawai[3]!] } } })).toBe(1);
  });
});
