import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/core/errors/domain-error";
import { PrismaRiwayatJabatanRepository } from "@/infrastructure/database/repositories/PrismaRiwayatJabatanRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaRiwayatJabatanRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaRiwayatJabatanRepository;
  let unitId: string;
  let pegawaiId: string;
  const idDibuat: string[] = [];

  async function seedPegawai(): Promise<string> {
    const akhiran = randomUUID().replace(/\D/g, "").padEnd(14, "7").slice(0, 14);
    const row = await prisma.pegawai.create({
      data: {
        nip: `2099${akhiran}`,
        namaLengkap: `Pegawai Riwayat Uji ${akhiran}`,
        email: `${akhiran}@uji.invalid`,
        unitKerjaId: unitId,
        jabatan: "Staf Uji",
        jenisJabatan: "PELAKSANA",
        golongan: "III/a",
        tanggalMasuk: new Date("2020-01-01"),
      },
      select: { id: true },
    });
    return row.id;
  }

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaRiwayatJabatanRepository(prisma);
    const unit = await prisma.unitKerja.create({
      data: { code: `UJI-RJ-${randomUUID().slice(0, 8)}`, name: "Unit Uji Repo Riwayat" },
    });
    unitId = unit.id;
    pegawaiId = await seedPegawai();
  });

  afterAll(async () => {
    await prisma.riwayatJabatan.deleteMany({ where: { id: { in: idDibuat } } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: unitId } });
    await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    await prisma.$disconnect();
  });

  function dtoRiwayat(tglMulai: Date, pegawai: string = pegawaiId) {
    const id = randomUUID();
    idDibuat.push(id);
    return {
      id,
      pegawaiId: pegawai,
      unitKerjaId: unitId,
      jabatan: `Jabatan Uji ${id.slice(0, 6)}`,
      tglMulai,
    };
  }

  it("create menyimpan baris dengan default null dan mengembalikan entity", async () => {
    const dto = dtoRiwayat(new Date("2020-01-01"));
    const dibuat = await repo.create(dto);
    expect(dibuat.id).toBe(dto.id);
    expect(dibuat.pegawaiId).toBe(pegawaiId);
    expect(dibuat.golongan).toBeNull();
    expect(dibuat.tglSelesai).toBeNull();
    expect(dibuat.keterangan).toBeNull();

    const baris = await prisma.riwayatJabatan.findUniqueOrThrow({ where: { id: dto.id } });
    expect(baris.jabatan).toBe(dto.jabatan);
  });

  it("findAll memfilter pegawai/unit, mengurutkan tglMulai terbaru dulu, dan membagi halaman", async () => {
    // Pegawai segar supaya total pasti hanya milik baris test ini.
    const pA = await seedPegawai();
    const pB = await seedPegawai();
    const r2020 = dtoRiwayat(new Date("2020-01-01"), pA);
    const r2021 = dtoRiwayat(new Date("2021-01-01"), pA);
    const r2022 = dtoRiwayat(new Date("2022-01-01"), pA);
    await repo.create(r2020);
    await repo.create(r2021);
    await repo.create(r2022);
    await repo.create(dtoRiwayat(new Date("2022-06-01"), pB));

    const milikPegawai = await repo.findAll({ pegawaiId: pA });
    expect(milikPegawai.total).toBe(3);
    expect(milikPegawai.data.map((r) => r.tglMulai.toISOString())).toEqual([
      "2022-01-01T00:00:00.000Z",
      "2021-01-01T00:00:00.000Z",
      "2020-01-01T00:00:00.000Z",
    ]);

    const halaman2 = await repo.findAll({ pegawaiId: pA, page: 2, limit: 2 });
    expect(halaman2.total).toBe(3);
    expect(halaman2.data.map((r) => r.tglMulai.toISOString())).toEqual([
      "2020-01-01T00:00:00.000Z",
    ]);

    const milikLain = await repo.findAll({ pegawaiId: pB });
    expect(milikLain.total).toBe(1);
    expect(milikLain.data[0]?.pegawaiId).toBe(pB);

    // Filter unit meliputi 4 baris test ini + 1 baris test create di atasnya.
    const perUnit = await repo.findAll({ unitKerjaId: unitId, limit: 10 });
    expect(perUnit.total).toBe(5);
    expect(perUnit.data.map((r) => r.id)).toEqual(
      expect.arrayContaining([r2020.id, r2021.id, r2022.id]),
    );
  });

  it("findById menemukan baris dan null untuk id tidak dikenal", async () => {
    const dto = dtoRiwayat(new Date("2023-03-01"));
    await repo.create(dto);
    expect((await repo.findById(dto.id))?.jabatan).toBe(dto.jabatan);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("update hanya mengubah field yang dikirim", async () => {
    const dto = dtoRiwayat(new Date("2022-01-01"));
    await repo.create(dto);
    const baru = await repo.update(dto.id, {
      jabatan: "Pranata Uji Baru",
      tglSelesai: new Date("2023-05-01"),
      keterangan: "selesai penugasan",
    });
    expect(baru.jabatan).toBe("Pranata Uji Baru");
    expect(baru.tglSelesai?.toISOString()).toBe("2023-05-01T00:00:00.000Z");
    expect(baru.keterangan).toBe("selesai penugasan");
    // Field yang tidak dikirim tidak berubah.
    expect(baru.tglMulai.toISOString()).toBe("2022-01-01T00:00:00.000Z");
    expect(baru.unitKerjaId).toBe(unitId);
    expect(baru.golongan).toBeNull();
  });

  it("delete adalah hard delete: baris hilang dari tabel", async () => {
    const dto = dtoRiwayat(new Date("2024-01-01"));
    await repo.create(dto);
    await repo.delete(dto.id);
    expect(await prisma.riwayatJabatan.count({ where: { id: dto.id } })).toBe(0);
    expect(await repo.findById(dto.id)).toBeNull();
  });

  it("create dengan id duplikat dipetakan menjadi ConflictError (P2002)", async () => {
    const dto = dtoRiwayat(new Date("2025-01-01"));
    await repo.create(dto);
    await expect(repo.create(dto)).rejects.toBeInstanceOf(ConflictError);
  });

  it("create dengan pegawai tidak dikenal gagal FK P2003 apa adanya", async () => {
    const dto = dtoRiwayat(new Date("2025-02-01"), randomUUID());
    let tertangkap: unknown;
    try {
      await repo.create(dto);
    } catch (error) {
      tertangkap = error;
    }
    expect(tertangkap).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((tertangkap as Prisma.PrismaClientKnownRequestError).code).toBe("P2003");
  });
});
