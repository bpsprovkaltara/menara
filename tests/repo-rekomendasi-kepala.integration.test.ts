import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaRekomendasiKepalaRepository } from "@/infrastructure/database/repositories/PrismaRekomendasiKepalaRepository";
import { PrismaRekomendasiKepalaStore } from "@/infrastructure/database/repositories/PrismaRekomendasiKepalaStore";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("rekomendasi kepala repository dan store melalui DB", () => {
  let prisma: PrismaClient;
  let repo: PrismaRekomendasiKepalaRepository;
  let store: PrismaRekomendasiKepalaStore;
  const periode = randomUUID();
  const units = [randomUUID(), randomUUID()];
  const pegawai = [randomUUID(), randomUUID(), randomUUID()];
  const ids = Array.from({ length: 7 }, () => randomUUID());
  const audit = { action: "CREATE" as const, actorId: null, before: null, after: { sintetis: true } };
  const data = (id: string, pegawaiId = pegawai[0]!, p = periode) => ({ id, pegawaiId, periode: p, modul: "MUTASI" as const, pengusulId: pegawai[2]!, catatan: "Catatan sintetis" });
  beforeAll(async () => {
    prisma = bukaPrismaUji(); repo = new PrismaRekomendasiKepalaRepository(prisma); store = new PrismaRekomendasiKepalaStore(prisma);
    for (const id of units) await prisma.unitKerja.create({ data: { id, code: id, name: "Unit sintetis" } });
    for (const [i, id] of pegawai.entries()) await prisma.pegawai.create({ data: {
      id, unitKerjaId: units[i === 1 ? 1 : 0]!, nip: id, email: `${id}@uji.test`, namaLengkap: `Pegawai sintetis ${i}`,
      jabatan: "Staf", jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
    } });
    for (const [i, id] of ids.slice(0, 4).entries()) await prisma.rekomendasiKepala.create({ data: {
      ...data(id, pegawai[i === 1 ? 1 : 0]!, i === 2 ? `${periode}-lain` : periode),
      ...(i === 3 ? { modul: "TBIB" as const } : {}), createdAt: new Date(Date.UTC(2026, 0, i + 1)),
    } });
  });
  afterAll(async () => {
    try {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: ids } } });
      await prisma.rekomendasiKepala.deleteMany({ where: { pegawaiId: { in: pegawai } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawai } } });
      await prisma.unitKerja.deleteMany({ where: { id: { in: units } } });
    } finally { await prisma.$disconnect(); }
  });

  it("filter periode/modul/pegawai dan scope kosong atau berisi tidak membocorkan unit lain", async () => {
    expect((await repo.findAll({ periode })).map((r) => r.id)).toEqual([ids[3]!, ids[1]!, ids[0]!]);
    expect((await repo.findAll({ periode, modul: "MUTASI", unitKerjaIds: [units[0]!] })).map((r) => r.id)).toEqual([ids[0]!]);
    expect((await repo.findAll({ periode, pegawaiId: pegawai[1]! })).map((r) => r.id)).toEqual([ids[1]!]);
    expect(await repo.findAll({ periode, unitKerjaIds: [] })).toEqual([]);
    expect((await repo.findAll({ pegawaiId: pegawai[0]!, modul: "MUTASI" })).map((r) => r.id)).toEqual([ids[2]!, ids[0]!]);
  });

  it("lookup menampilkan nama relasi dan menyembunyikan soft delete pada semua jalur baca", async () => {
    const row = await repo.findById(ids[0]!);
    expect(row?.pegawaiNama).toBe("Pegawai sintetis 0");
    expect(row?.pengusulNama).toBe("Pegawai sintetis 2");
    expect((await repo.findOne(pegawai[0]!, periode, "MUTASI", pegawai[2]!))?.toJSON()).toEqual(row?.toJSON());
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await repo.findOne(pegawai[0]!, periode, "MUTASI", pegawai[1]!)).toBeNull();
    await prisma.rekomendasiKepala.update({ where: { id: ids[0]! }, data: { deletedAt: new Date() } });
    expect(await repo.findById(ids[0]!)).toBeNull();
    expect(await repo.findOne(pegawai[0]!, periode, "MUTASI", pegawai[2]!)).toBeNull();
    expect((await repo.findAll({ periode })).map((r) => r.id)).toEqual([ids[3]!, ids[1]!]);
  });

  it("store menghidupkan rekomendasi lama lalu update tanpa duplikasi dan mencatat audit", async () => {
    await store.upsertDenganAudit({ ...data(ids[0]!), catatan: null }, audit);
    const row = await prisma.rekomendasiKepala.findUniqueOrThrow({ where: { id: ids[0]! } });
    expect(row.deletedAt).toBeNull(); expect(row.catatan).toBeNull();
    await store.upsertDenganAudit({ ...data(ids[0]!), catatan: "Diubah" }, { ...audit, action: "UPDATE", before: { catatan: null }, after: { catatan: "Diubah" } });
    expect((await repo.findById(ids[0]!))?.catatan).toBe("Diubah");
    expect(await prisma.rekomendasiKepala.count({ where: { pegawaiId: pegawai[0]!, periode, modul: "MUTASI" } })).toBe(1);
    const logs = await prisma.auditLog.findMany({ where: { entityId: ids[0]! } });
    expect(logs).toHaveLength(2);
    expect(logs.find((r) => r.action === "UPDATE")).toMatchObject({ entity: "rekomendasi_kepala", actorId: null, before: { catatan: null }, after: { catatan: "Diubah" } });
    await store.upsertDenganAudit(data(ids[4]!, pegawai[1]!, `${periode}-baru`), audit);
    expect((await repo.findById(ids[4]!))?.pegawaiId).toBe(pegawai[1]!);
    expect(await prisma.auditLog.count({ where: { entityId: ids[4]!, action: "CREATE" } })).toBe(1);
  });

  it("store membedakan pegawai terhapus untuk scope tulis dan hapus historis", async () => {
    expect(await store.findUnitKerjaPegawaiAktif(pegawai[1]!)).toEqual({ unitKerjaId: units[1]! });
    await prisma.pegawai.update({ where: { id: pegawai[1]! }, data: { deletedAt: new Date() } });
    expect(await store.findUnitKerjaPegawaiAktif(pegawai[1]!)).toBeNull();
    expect(await store.findUnitKerjaPegawai(pegawai[1]!)).toEqual({ unitKerjaId: units[1]! });
    expect(await store.findUnitKerjaPegawai(randomUUID())).toBeNull();
    expect(await store.findUnitKerjaPegawaiAktif(randomUUID())).toBeNull();
  });

  it("audit gagal membatalkan create maupun delete dalam transaksi", async () => {
    // PostgreSQL JSONB menolak karakter NUL; audit gagal sesudah mutasi SQL.
    const gagal = { ...audit, after: { nilai: "\u0000" } };
    await expect(store.upsertDenganAudit(data(ids[5]!, pegawai[0]!, `${periode}-rollback`), gagal)).rejects.toThrow();
    expect(await prisma.rekomendasiKepala.findUnique({ where: { id: ids[5]! } })).toBeNull();
    await expect(store.deleteDenganAudit(ids[4]!, gagal)).rejects.toThrow();
    expect(await repo.findById(ids[4]!)).not.toBeNull();
    expect(await prisma.auditLog.count({ where: { entityId: ids[5]! } })).toBe(0);
  });

  it("kedua delete menghapus fisik; store menyimpan audit delete", async () => {
    await store.deleteDenganAudit(ids[4]!, { ...audit, action: "DELETE", after: null });
    expect(await prisma.rekomendasiKepala.findUnique({ where: { id: ids[4]! } })).toBeNull();
    expect(await prisma.auditLog.findFirst({ where: { entityId: ids[4]!, action: "DELETE" } })).toMatchObject({ entity: "rekomendasi_kepala", after: null });
    await repo.delete(ids[3]!);
    expect(await prisma.rekomendasiKepala.findUnique({ where: { id: ids[3]! } })).toBeNull();
    // perilaku saat ini: repository delete meneruskan P2025 mentah.
    await expect(repo.delete(ids[3]!)).rejects.toMatchObject({ code: "P2025" });
  });
});
