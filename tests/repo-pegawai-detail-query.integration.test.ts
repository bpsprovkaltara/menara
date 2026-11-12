import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaPegawaiDetailQuery } from "@/infrastructure/database/repositories/PrismaPegawaiDetailQuery";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaPegawaiDetailQuery (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaPegawaiDetailQuery;
  const marker = randomUUID();
  const unitId = randomUUID();
  const jenjangId = randomUUID();
  const jabatanId = randomUUID();
  const ids = Array.from({ length: 3 }, () => randomUUID());
  const timIds = [randomUUID(), randomUUID()];
  const riwayatIds = Array.from({ length: 3 }, () => randomUUID());
  const anggotaIds = Array.from({ length: 3 }, () => randomUUID());
  const akunId = randomUUID();

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaPegawaiDetailQuery(prisma);
    await prisma.unitKerja.create({ data: { id: unitId, code: marker, name: "Unit sintetis" } });
    await prisma.jenjangJabatan.create({ data: { id: jenjangId, nama: marker, kategori: "KEAHLIAN", koefisienTahunan: 25 } });
    await prisma.jabatanPenugasan.create({ data: { id: jabatanId, kode: marker, nama: "Anggota sintetis" } });
    for (const [i, id] of ids.entries()) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unitId, nip: id, email: `${id}@uji.test`, namaLengkap: `Pegawai sintetis ${i}`, jabatan: "Staf",
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
        jenjangJabatanId: i === 0 ? jenjangId : null, deletedAt: i === 2 ? new Date("2026-01-01") : null,
      } });
    }
    await prisma.pegawai.update({ where: { id: ids[0]! }, data: { atasanId: ids[1]! } });
    await prisma.user.create({ data: { id: akunId, pegawaiId: ids[0]!, email: `${akunId}@uji.test`, password: "bukan-kredensial-nyata", name: "Akun sintetis", activeRole: "ADMIN", roles: { create: [{ role: "ADMIN" }, { role: "PEGAWAI" }] } } });
    await prisma.user.create({ data: { pegawaiId: ids[1]!, email: `${randomUUID()}@uji.test`, password: "bukan-kredensial-nyata", name: "Akun dihapus", deletedAt: new Date("2026-01-01") } });
    for (const [i, id] of riwayatIds.entries()) {
      await prisma.riwayatJabatan.create({ data: { id, pegawaiId: ids[0]!, unitKerjaId: unitId, jabatan: `Riwayat ${i}`, tglMulai: new Date(`${2022 + i}-01-01`), tglSelesai: i === 2 ? null : new Date(`${2023 + i}-01-01`) } });
    }
    await prisma.riwayatJabatan.create({ data: { pegawaiId: ids[1]!, unitKerjaId: unitId, jabatan: "Riwayat pegawai lain", tglMulai: new Date("2026-01-01") } });
    for (const [i, id] of timIds.entries()) {
      await prisma.timKerja.create({ data: { id, nama: `Tim sintetis ${i}`, berlakuPadaJenisSatker: [] } });
    }
    for (const [i, id] of anggotaIds.entries()) {
      await prisma.keanggotaanTim.create({ data: { id, pegawaiId: ids[0]!, unitKerjaId: unitId, timKerjaId: timIds[i === 1 ? 1 : 0]!, jabatanPenugasanId: jabatanId, tglMulai: new Date(`${2022 + i}-01-01`), tglSelesai: i === 2 ? new Date("2025-01-01") : null } });
    }
    await prisma.keanggotaanTim.create({ data: { pegawaiId: ids[1]!, unitKerjaId: unitId, timKerjaId: timIds[0]!, jabatanPenugasanId: jabatanId, tglMulai: new Date("2026-01-01") } });
  });

  afterAll(async () => {
    try {
      await prisma.keanggotaanTim.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.riwayatJabatan.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.user.deleteMany({ where: { pegawaiId: { in: ids } } });
      await prisma.pegawai.updateMany({ where: { id: { in: ids } }, data: { atasanId: null } });
      await prisma.pegawai.deleteMany({ where: { id: { in: ids } } });
      await prisma.timKerja.deleteMany({ where: { id: { in: timIds } } });
      await prisma.jabatanPenugasan.deleteMany({ where: { id: jabatanId } });
      await prisma.jenjangJabatan.deleteMany({ where: { id: jenjangId } });
      await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    } finally { await prisma.$disconnect(); }
  });

  it("profil, atasan, akun dan peran dipetakan tanpa kolom password", async () => {
    const row = await repo.findDetail({ id: ids[0]!, riwayatSkip: 0, riwayatTake: 10 });
    expect(row).not.toBeNull();
    expect(row!.pegawai.toJSON()).toMatchObject({ id: ids[0], nip: ids[0], namaLengkap: "Pegawai sintetis 0", atasanId: ids[1] });
    expect(row!.unitKerjaNama).toBe("Unit sintetis");
    expect(row!.jenjangNama).toBe(marker);
    expect(row!.atasan).toEqual({ id: ids[1]!, namaLengkap: "Pegawai sintetis 1" });
    expect(row!.userAkun).toEqual({ id: akunId, email: `${akunId}@uji.test`, name: "Akun sintetis", isActive: true, activeRole: "ADMIN", roles: expect.arrayContaining([{ role: "ADMIN" }, { role: "PEGAWAI" }]) });
    expect(row!.userAkun!.roles).toHaveLength(2);
  });

  it("riwayat terbaru dahulu, skip/take tidak mengubah total atau scope pegawai", async () => {
    const row = await repo.findDetail({ id: ids[0]!, riwayatSkip: 1, riwayatTake: 1 });
    expect(row!.totalRiwayatJabatan).toBe(3);
    expect(row!.riwayatJabatan).toEqual([{ id: riwayatIds[1]!, jabatan: "Riwayat 1", tglMulai: new Date("2023-01-01"), tglSelesai: new Date("2024-01-01"), unitKerjaNama: "Unit sintetis" }]);
    const semua = await repo.findDetail({ id: ids[0]!, riwayatSkip: 0, riwayatTake: 10 });
    expect(semua!.riwayatJabatan.map((r) => r.id)).toEqual([...riwayatIds].reverse());
    const habis = await repo.findDetail({ id: ids[0]!, riwayatSkip: 3, riwayatTake: 1 });
    expect(habis!.riwayatJabatan).toEqual([]);
    expect(habis!.totalRiwayatJabatan).toBe(3);
  });

  it("keanggotaan hanya pegawai diminta dan yang belum selesai, terbaru dahulu", async () => {
    const row = await repo.findDetail({ id: ids[0]!, riwayatSkip: 0, riwayatTake: 1 });
    expect(row!.keanggotaanAktif).toEqual([1, 0].map((i) => ({ id: anggotaIds[i]!, timNama: `Tim sintetis ${i}`, satkerNama: "Unit sintetis", jabatanPenugasanNama: "Anggota sintetis" })));
  });

  it("relasi opsional dan akun soft delete menjadi null, pegawai terhapus tidak tampil", async () => {
    const row = await repo.findDetail({ id: ids[1]!, riwayatSkip: 0, riwayatTake: 1 });
    expect(row).not.toBeNull();
    expect(row!.jenjangNama).toBeNull();
    expect(row!.atasan).toBeNull();
    expect(row!.userAkun).toBeNull();
    expect(await repo.findDetail({ id: ids[2]!, riwayatSkip: 0, riwayatTake: 1 })).toBeNull();
    expect(await repo.findDetail({ id: randomUUID(), riwayatSkip: 0, riwayatTake: 1 })).toBeNull();
  });
});
