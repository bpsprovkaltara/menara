/**
 * Integration test: race pada PrismaRencanaPenugasanRepository.realisasi.
 *
 * Membuktikan compare-and-swap (updateMany where realisasiPada:null) menutup
 * TOCTOU: dua pemanggilan realisasi() bersamaan pada rencana yang sama
 * menghasilkan tepat satu sukses dan satu ConflictError, dan tepat satu
 * baris PenugasanJabatan baru (bukan dua). Kalah yang throw di dalam
 * $transaction di-rollback Prisma — tidak ada tulisan parsial.
 *
 * Hanya aktif untuk host localhost/127.0.0.1 dengan database persis
 * `menara_test` (invariant repo: integration test tidak pernah mengarah ke
 * DB dev/produksi).
 */

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaRencanaPenugasanRepository } from "@/infrastructure/database/repositories/PrismaRencanaPenugasanRepository";
import { ConflictError } from "@/core/errors/domain-error";

function safeTestDatabaseUrl(): string | null {
  const value = process.env.DATABASE_URL;
  if (!value) return null;
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return isLocal && database === "menara_test" ? value : null;
}

const databaseUrl = safeTestDatabaseUrl();

describe.runIf(databaseUrl)("realisasi rencana-penugasan race", () => {
  let prisma: PrismaClient;
  let repo: PrismaRencanaPenugasanRepository;

  const marker = `race-${randomUUID()}`;
  const unitId = randomUUID();
  const formasiId = randomUUID();
  const pegawaiId = randomUUID();
  const rencanaId = randomUUID();
  const nip = `1990010120200110${marker.slice(0, 4)}`;
  const email = `${marker}@example.test`;
  const tahun = 2026;

  beforeAll(async () => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    repo = new PrismaRencanaPenugasanRepository(prisma);

    // Seed: UnitKerja → FormasiJabatan → Pegawai (aktif) → RencanaPenugasan.
    await prisma.unitKerja.create({
      data: { id: unitId, code: marker, name: `Satker ${marker}`, level: 1 },
    });
    // Formasi menunjuk katalog; nama jabatan tidak lagi disimpan per kursi.
    const jabatan = await prisma.jabatan.create({
      data: {
        nama: `Jabatan ${marker}`,
        rumpun: `Jabatan ${marker}`,
        jenisJabatan: "FUNGSIONAL",
      },
      select: { id: true },
    });
    await prisma.formasiJabatan.create({
      data: { id: formasiId, satkerId: unitId, jabatanId: jabatan.id },
    });
    await prisma.pegawai.create({
      data: {
        id: pegawaiId,
        unitKerjaId: unitId,
        nip,
        namaLengkap: `Pegawai ${marker}`,
        email,
        jabatan: "Statistisi",
        jenisJabatan: "FUNGSIONAL",
        golongan: "III/a",
        status: "AKTIF",
        tanggalMasuk: new Date(Date.UTC(2020, 0, 1)),
      },
    });
    await prisma.rencanaPenugasan.create({
      data: {
        id: rencanaId,
        tahun,
        jenis: "PROMOSI",
        pegawaiId,
        formasiJabatanId: formasiId,
        jumlah: 1,
      },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    // Bersihkan urutan FK: penugasan → rencana → pegawai → formasi → unit.
    await prisma.penugasanJabatan.deleteMany({ where: { pegawaiId } }).catch(() => {});
    await prisma.rencanaPenugasan.deleteMany({ where: { id: rencanaId } }).catch(() => {});
    await prisma.pegawai.deleteMany({ where: { id: pegawaiId } }).catch(() => {});
    await prisma.formasiJabatan.deleteMany({ where: { id: formasiId } }).catch(() => {});
    await prisma.unitKerja.deleteMany({ where: { id: unitId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it("tepat satu sukses dan satu ConflictError; tepat satu PenugasanJabatan baru", async () => {
    const tanggalEfektif = new Date(Date.UTC(tahun, 0, 1));
    const realisasiPada = new Date(Date.UTC(tahun, 5, 15));
    const input = {
      id: rencanaId,
      pegawaiId,
      formasiJabatanId: formasiId,
      satkerFormasi: unitId,
      tanggalEfektif,
      realisasiPada,
    };

    const results = await Promise.allSettled([
      repo.realisasi(input),
      repo.realisasi(input),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const reason = (rejected[0] as PromiseRejectedResult).reason;
    expect(reason).toBeInstanceOf(ConflictError);

    // Tepat satu baris PenugasanJabatan untuk pegawai ini (bukan dua).
    const count = await prisma.penugasanJabatan.count({
      where: { pegawaiId },
    });
    expect(count).toBe(1);

    // Rencana tercatat direalisasikan.
    const rencana = await prisma.rencanaPenugasan.findUniqueOrThrow({
      where: { id: rencanaId },
    });
    expect(rencana.realisasiPada).toEqual(realisasiPada);
    expect(rencana.realisasiPenugasanId).not.toBeNull();
  });
});
