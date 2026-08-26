/**
 * Integration test: race pada PrismaPeriodePerencanaanRepository.finalisasi.
 *
 * Membuktikan compare-and-swap (updateMany where finalisasiPada:null) menutup
 * TOCTOU pada finalisasi: dua pemanggilan finalisasi() bersamaan pada periode
 * yang sama menghasilkan tepat satu sukses dan satu ConflictError, dan
 * `finalisasiOlehId` tercatat untuk pemanggil yang menang (atribusi audit
 * tidak rusak). Kalah yang throw di dalam $transaction di-rollback Prisma.
 *
 * Hanya aktif untuk host localhost/127.0.0.1 dengan database persis
 * `menara_test`.
 */

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPeriodePerencanaanRepository } from "@/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository";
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

describe.runIf(databaseUrl)("finalisasi periode-perencanaan race", () => {
  let prisma: PrismaClient;
  let repo: PrismaPeriodePerencanaanRepository;

  const marker = `race-${randomUUID()}`;
  const periodeId = randomUUID();
  const userA = randomUUID();
  const userB = randomUUID();
  const tahun = 2026;

  beforeAll(async () => {
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl! }) });
    repo = new PrismaPeriodePerencanaanRepository(prisma);

    // Seed: 2 User (sebagai finalisasiOleh) + 1 PeriodePerencanaan belum final.
    await prisma.user.create({
      data: { id: userA, email: `a-${marker}@example.test`, password: "x", name: "A" },
    });
    await prisma.user.create({
      data: { id: userB, email: `b-${marker}@example.test`, password: "x", name: "B" },
    });
    await prisma.periodePerencanaan.create({
      data: {
        id: periodeId,
        tahun,
        semester: 1,
        tanggalMulai: new Date(Date.UTC(tahun, 0, 1)),
        tanggalSelesai: new Date(Date.UTC(tahun, 5, 30)),
      },
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await prisma.periodePerencanaan.deleteMany({ where: { id: periodeId } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [userA, userB] } } }).catch(() => {});
    await prisma.$disconnect();
  });

  it("tepat satu sukses dan satu ConflictError; finalisasiOlehId = pemenang", async () => {
    const pada = new Date(Date.UTC(tahun, 5, 15));

    const results = await Promise.allSettled([
      repo.finalisasi(periodeId, userA, pada),
      repo.finalisasi(periodeId, userB, pada),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<unknown>[];
    const rejected = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(ConflictError);

    const winnerId = (fulfilled[0].value as { finalisasiOlehId: string | null }).finalisasiOlehId;
    expect([userA, userB]).toContain(winnerId);

    const row = await prisma.periodePerencanaan.findUniqueOrThrow({
      where: { id: periodeId },
    });
    expect(row.finalisasiPada).toEqual(pada);
    expect(row.finalisasiOlehId).toBe(winnerId);
  });
});
