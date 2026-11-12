import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ConflictError } from "@/core/errors/domain-error";
import { PrismaDokumenKepegawaianRepository } from "@/infrastructure/database/repositories/PrismaDokumenKepegawaianRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("PrismaDokumenKepegawaianRepository (DB uji)", () => {
  let prisma: PrismaClient;
  let repo: PrismaDokumenKepegawaianRepository;
  let unitId: string;
  let pegawaiId: string;
  let unggahUserId: string;
  const idDibuat: string[] = [];

  /** Seed pegawai uji langsung lewat Prisma. */
  async function seedPegawaiDokumen(): Promise<string> {
    const akhiran = randomUUID().replace(/\D/g, "").padEnd(14, "7").slice(0, 14);
    return (
      await prisma.pegawai.create({
        data: {
          nip: `2099${akhiran}`,
          namaLengkap: `Pegawai Dokumen Uji ${akhiran}`,
          email: `${akhiran}@uji.invalid`,
          unitKerjaId: unitId,
          jabatan: "Staf Uji",
          jenisJabatan: "PELAKSANA",
          golongan: "III/a",
          tanggalMasuk: new Date("2020-01-01"),
        },
        select: { id: true },
      })
    ).id;
  }

  beforeAll(async () => {
    prisma = bukaPrismaUji();
    repo = new PrismaDokumenKepegawaianRepository(prisma);
    const unit = await prisma.unitKerja.create({
      data: { code: `UJI-DOK-${randomUUID().slice(0, 8)}`, name: "Unit Uji Repo Dokumen" },
    });
    unitId = unit.id;
    pegawaiId = await seedPegawaiDokumen();

    const akhiran = randomUUID().replace(/\D/g, "").padEnd(14, "7").slice(0, 14);
    unggahUserId = (
      await prisma.user.create({
        data: {
          email: `unggah-${akhiran}@uji.invalid`,
          name: "Pengunggah Uji",
          password: "unused",
        },
        select: { id: true },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.dokumenKepegawaian.deleteMany({ where: { id: { in: idDibuat } } });
    await prisma.user.deleteMany({ where: { id: unggahUserId } });
    await prisma.pegawai.deleteMany({ where: { unitKerjaId: unitId } });
    await prisma.unitKerja.deleteMany({ where: { id: unitId } });
    await prisma.$disconnect();
  });

  function dtoDokumen(overrides: Record<string, unknown> = {}) {
    const id = randomUUID();
    idDibuat.push(id);
    return {
      id,
      pegawaiId,
      jenis: "SK_PENGANGKATAN" as const,
      nama: `Dokumen Uji ${id.slice(0, 6)}`,
      fileUrl: `https://uji.invalid/${id}.pdf`,
      ...overrides,
    };
  }

  /** Baris dengan uploadedAt eksplisit untuk uji urutan yang deterministik. */
  async function seedDokumenLama(
    pegawai: string,
    uploadedAt: Date,
    jenis: "IJAZAH" | "SERTIFIKAT",
  ) {
    const id = randomUUID();
    idDibuat.push(id);
    await prisma.dokumenKepegawaian.create({
      data: {
        id,
        pegawaiId: pegawai,
        uploadedById: unggahUserId,
        jenis,
        nama: `Dokumen Lama ${id.slice(0, 6)}`,
        fileUrl: `https://uji.invalid/${id}.pdf`,
        uploadedAt,
      },
    });
    return id;
  }

  it("create menyimpan baris dengan default null dan penautan pengunggah", async () => {
    const dto = dtoDokumen({ uploadedById: unggahUserId, fileSize: 2048, mimeType: "application/pdf" });
    const dibuat = await repo.create(dto);
    expect(dibuat.id).toBe(dto.id);
    expect(dibuat.jenis).toBe("SK_PENGANGKATAN");
    expect(dibuat.uploadedById).toBe(unggahUserId);
    expect(dibuat.fileSize).toBe(2048);
    expect(dibuat.keterangan).toBeNull();
    expect(dibuat.deletedAt).toBeNull();

    const baris = await prisma.dokumenKepegawaian.findUniqueOrThrow({ where: { id: dto.id } });
    expect(baris.mimeType).toBe("application/pdf");
    expect(baris.uploadedById).toBe(unggahUserId);
  });

  it("findById menemukan baris live dan null untuk id tidak dikenal", async () => {
    const dto = dtoDokumen();
    await repo.create(dto);
    expect((await repo.findById(dto.id))?.nama).toBe(dto.nama);
    expect(await repo.findById(randomUUID())).toBeNull();
  });

  it("findAll memfilter jenis, mengurutkan terbaru dulu, membagi halaman, dan mengecualikan soft delete", async () => {
    // Pegawai segar supaya total pasti hanya milik baris test ini.
    const pA = await seedPegawaiDokumen();
    const baru = await repo.create(dtoDokumen({ pegawaiId: pA }));
    const ijazah2022 = await seedDokumenLama(pA, new Date("2022-06-01"), "IJAZAH");
    const sertifikat2021 = await seedDokumenLama(pA, new Date("2021-06-01"), "SERTIFIKAT");
    const ijazah2020 = await seedDokumenLama(pA, new Date("2020-06-01"), "IJAZAH");

    const semua = await repo.findAll({ pegawaiId: pA });
    expect(semua.total).toBe(4);
    expect(semua.data.map((d) => d.id)).toEqual([
      baru.id,
      ijazah2022,
      sertifikat2021,
      ijazah2020,
    ]);

    const hanyaIjazah = await repo.findAll({ pegawaiId: pA, jenis: "IJAZAH" });
    expect(hanyaIjazah.total).toBe(2);
    expect(hanyaIjazah.data.map((d) => d.id)).toEqual([ijazah2022, ijazah2020]);

    const halaman2 = await repo.findAll({ pegawaiId: pA, page: 2, limit: 3 });
    expect(halaman2.total).toBe(4);
    expect(halaman2.data.map((d) => d.id)).toEqual([ijazah2020]);

    // Soft delete menyembunyikan baris dari findById dan findAll, baris tetap ada.
    await repo.delete(ijazah2022);
    expect(await repo.findById(ijazah2022)).toBeNull();
    expect(
      (await prisma.dokumenKepegawaian.findUniqueOrThrow({ where: { id: ijazah2022 } }))
        .deletedAt,
    ).not.toBeNull();
    const setelahHapus = await repo.findAll({ pegawaiId: pA });
    expect(setelahHapus.total).toBe(3);
    expect(setelahHapus.data.map((d) => d.id)).not.toContain(ijazah2022);
  });

  it("update hanya mengubah field yang dikirim", async () => {
    const dto = dtoDokumen({ fileSize: 1000, mimeType: "application/pdf" });
    await repo.create(dto);
    const baru = await repo.update(dto.id, {
      nama: "Nama Dokumen Baru",
      fileSize: 4096,
      keterangan: "revisi",
    });
    expect(baru.nama).toBe("Nama Dokumen Baru");
    expect(baru.fileSize).toBe(4096);
    expect(baru.keterangan).toBe("revisi");
    // Field yang tidak dikirim tidak berubah.
    expect(baru.jenis).toBe("SK_PENGANGKATAN");
    expect(baru.fileUrl).toBe(dto.fileUrl);
    expect(baru.mimeType).toBe("application/pdf");
  });

  it("create dengan id duplikat dipetakan menjadi ConflictError (P2002)", async () => {
    const dto = dtoDokumen();
    await repo.create(dto);
    await expect(repo.create(dto)).rejects.toBeInstanceOf(ConflictError);
  });

  it("create dengan pegawai tidak dikenal gagal FK P2003 apa adanya", async () => {
    const dto = dtoDokumen({ pegawaiId: randomUUID() });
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
