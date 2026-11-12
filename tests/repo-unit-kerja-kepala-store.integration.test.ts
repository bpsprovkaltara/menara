import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";
import { PrismaUnitKerjaKepalaStore } from "@/infrastructure/database/repositories/PrismaUnitKerjaKepalaStore";
import { NotFoundError } from "@/core/errors/domain-error";

describeRunIf(databaseUrlUji)("PrismaUnitKerjaKepalaStore (DB uji)", () => {
  let prisma: PrismaClient;
  const marker = `uji-a-${randomUUID()}`;
  const unit = randomUUID();
  const unitHapus = randomUUID();
  const jabatan = randomUUID();
  const pegawai = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const formasi = randomUUID();
  const formasiHapus = randomUUID();
  const mulai = new Date("2025-01-01T00:00:00Z");
  let store: PrismaUnitKerjaKepalaStore;
  beforeAll(async () => {
    prisma = bukaPrismaUji();
    store = new PrismaUnitKerjaKepalaStore(prisma);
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
  it("findUnitKerjaAktif hanya mengembalikan unit belum dihapus dan proyeksi kepala", async () => {
    expect(await store.findUnitKerjaAktif(unit)).toEqual({ id: unit, kepalaId: null, jabatanKepalaId: jabatan });
    expect(await store.findUnitKerjaAktif(unitHapus)).toBeNull();
    expect(await store.findUnitKerjaAktif(randomUUID())).toBeNull();
  });
  it("findPegawai menyaring soft delete tetapi status nonaktif tetap diproyeksikan", async () => {
    expect(await store.findPegawai(pegawai[1]!)).toEqual({ id: pegawai[1]!, namaLengkap: "Pegawai sintetis 1", status: "NON_AKTIF", unitKerjaId: unit, jabatanId: jabatan });
    expect(await store.findPegawai(pegawai[2]!)).toBeNull();
    expect(await store.findPegawai(randomUUID())).toBeNull();
  });
  it("penetapan dan pelepasan kepala menyimpan audit lengkap dalam DB", async () => {
    const actorId = randomUUID();
    await store.tetapkanKepalaDenganAudit(unit, pegawai[0]!, { action: "UPDATE", actorId, before: { kepalaId: null }, after: { kepalaId: pegawai[0]! }, catatan: "Penetapan sintetis" });
    expect((await prisma.unitKerja.findUniqueOrThrow({ where: { id: unit } })).kepalaId).toBe(pegawai[0]!);
    expect(await prisma.auditLog.findMany({ where: { entityId: unit } })).toEqual([expect.objectContaining({ entity: "unit_kerja", entityId: unit, action: "UPDATE", actorId, before: { kepalaId: null }, after: { kepalaId: pegawai[0]! }, catatan: "Penetapan sintetis", occurredAt: expect.any(Date) })]);
    await store.tetapkanKepalaDenganAudit(unit, null, { action: "UPDATE", actorId: null, before: null, after: null });
    expect((await store.findUnitKerjaAktif(unit))?.kepalaId).toBeNull();
    expect(await prisma.auditLog.count({ where: { entityId: unit } })).toBe(2);
    expect(await prisma.auditLog.findFirst({ where: { entityId: unit, actorId: null } })).toEqual(expect.objectContaining({ before: null, after: null, catatan: null }));
  });
  it("kegagalan audit membatalkan perubahan kepala; unit hilang dipetakan NotFoundError", async () => {
    const sebelum = await prisma.auditLog.count({ where: { entityId: unit } });
    // PostgreSQL menolak NUL pada teks audit, sesudah update kepala dalam transaksi yang sama.
    await expect(store.tetapkanKepalaDenganAudit(unit, pegawai[0]!, { action: "UPDATE", actorId: null, before: null, after: null, catatan: "\u0000" })).rejects.toThrow();
    expect((await store.findUnitKerjaAktif(unit))?.kepalaId).toBeNull();
    expect(await prisma.auditLog.count({ where: { entityId: unit } })).toBe(sebelum);
    await expect(store.tetapkanKepalaDenganAudit(randomUUID(), null, { action: "UPDATE", actorId: null, before: null, after: null })).rejects.toBeInstanceOf(NotFoundError);
    expect(await prisma.auditLog.count({ where: { entityId: unit } })).toBe(sebelum);
  });
});
