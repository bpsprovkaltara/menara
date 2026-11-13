import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { PenilaianTugasBelajar } from "@/core/entities/PenilaianTugasBelajar";
import { PrismaPenilaianTugasBelajarRepository } from "@/infrastructure/database/repositories/PrismaPenilaianTugasBelajarRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaPenilaianTugasBelajarRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaPenilaianTugasBelajarRepository;
  const marker = randomUUID();
  const unitId = randomUUID();
  const pegawaiIds = [randomUUID(), randomUUID()];
  const periode = `${marker}-S1`;

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaPenilaianTugasBelajarRepository(prisma);
    await prisma.unitKerja.create({ data: { id: unitId, code: marker, name: "Unit sintetis" } });
    for (const id of pegawaiIds) {
      await prisma.pegawai.create({ data: {
        id, unitKerjaId: unitId, nip: randomUUID().replace(/\D/g, "").slice(0, 17).padEnd(18, "0"),
        email: `${id}@uji.test`, namaLengkap: "Pegawai sintetis", jabatan: "Staf",
        jenisJabatan: "PELAKSANA", golongan: "III/a", tanggalMasuk: new Date("2020-01-01"),
      } });
    }
  });

  afterAll(async () => {
    try {
      await prisma.penilaianTugasBelajar.deleteMany({ where: { pegawaiId: { in: pegawaiIds } } });
      await prisma.pegawai.deleteMany({ where: { id: { in: pegawaiIds } } });
      await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it("upsert membuat entity lengkap dan memperbarui kunci sama tanpa duplikasi", async () => {
    const awal = await repo.upsert({ pegawaiId: pegawaiIds[0]!, periode, totalPoin: 12.5, jenjangTujuan: "S2" });
    expect(awal).toBeInstanceOf(PenilaianTugasBelajar);
    expect(awal.toJSON()).toEqual(await prisma.penilaianTugasBelajar.findUniqueOrThrow({ where: { id: awal.id } }));
    expect(awal.pegawaiId).toBe(pegawaiIds[0]!);
    expect(awal.periode).toBe(periode);
    expect(awal.totalPoin).toBe(12.5);
    expect(awal.jenjangTujuan).toBe("S2");
    expect(awal.createdAt).toBeInstanceOf(Date);
    expect(awal.updatedAt).toBeInstanceOf(Date);
    const hasil = await repo.upsert({ pegawaiId: pegawaiIds[0]!, periode, totalPoin: 0, jenjangTujuan: null });
    expect(hasil.id).toBe(awal.id);
    expect(hasil.createdAt).toEqual(awal.createdAt);
    expect(hasil.totalPoin).toBe(0);
    expect(hasil.jenjangTujuan).toBeNull();
    expect((await repo.findById(hasil.id))?.toJSON()).toEqual(hasil.toJSON());
    expect(await repo.findById(randomUUID())).toBeNull();
    expect(await prisma.penilaianTugasBelajar.count({ where: { pegawaiId: pegawaiIds[0], periode } })).toBe(1);
  });

  it("filter pegawai/periode independen dan gabungan, urutan poin turun, paginasi beserta total", async () => {
    await repo.upsert({ pegawaiId: pegawaiIds[0]!, periode: `${marker}-S2`, totalPoin: 80.5, jenjangTujuan: "S3" });
    await repo.upsert({ pegawaiId: pegawaiIds[0]!, periode: `${marker}-S3`, totalPoin: 40, jenjangTujuan: null });
    await repo.upsert({ pegawaiId: pegawaiIds[1]!, periode, totalPoin: 100, jenjangTujuan: "S2" });
    const perPegawai = await repo.findAll({ pegawaiId: pegawaiIds[0]! });
    expect(perPegawai.data.map((r) => r.totalPoin)).toEqual([80.5, 40, 0]);
    expect(perPegawai.total).toBe(3);
    const perPeriode = await repo.findAll({ periode });
    expect(perPeriode.data.map((r) => r.pegawaiId)).toEqual([pegawaiIds[1]!, pegawaiIds[0]!]);
    expect(perPeriode.total).toBe(2);
    const gabungan = await repo.findAll({ pegawaiId: pegawaiIds[0]!, periode });
    expect(gabungan.data.map((r) => r.totalPoin)).toEqual([0]);
    expect(gabungan.total).toBe(1);
    const kedua = await repo.findAll({ pegawaiId: pegawaiIds[0]!, page: 2, limit: 1 });
    expect(kedua.data.map((r) => r.totalPoin)).toEqual([40]);
    expect(kedua.total).toBe(3);
    const kosong = await repo.findAll({ pegawaiId: pegawaiIds[0]!, page: 4, limit: 1 });
    expect(kosong).toEqual({ data: [], total: 3 });
    expect(await repo.findAll({ pegawaiId: randomUUID(), periode })).toEqual({ data: [], total: 0 });
  });

  it("delete menghapus fisik dan id tidak dikenal mengeluarkan P2025 mentah", async () => {
    const dibuat = await repo.upsert({ pegawaiId: pegawaiIds[1]!, periode: `${marker}-hapus`, totalPoin: 3, jenjangTujuan: null });
    await repo.delete(dibuat.id);
    expect(await repo.findById(dibuat.id)).toBeNull();
    expect(await prisma.penilaianTugasBelajar.count({ where: { id: dibuat.id } })).toBe(0);
    await expect(repo.delete(dibuat.id)).rejects.toMatchObject({ code: "P2025" });
  });

  it("FK pegawai tak dikenal tetap error Prisma P2003 dan tidak menyimpan baris", async () => {
    // Repo ini tidak menggunakan withPrismaErrorMapping; FK tetap error Prisma mentah.
    const pegawaiId = randomUUID();
    const error = await repo.upsert({ pegawaiId, periode, totalPoin: 1, jenjangTujuan: null }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(error).toMatchObject({ code: "P2003" });
    expect(await prisma.penilaianTugasBelajar.count({ where: { pegawaiId } })).toBe(0);
  });
});
