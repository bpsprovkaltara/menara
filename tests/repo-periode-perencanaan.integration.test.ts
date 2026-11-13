import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PrismaClient } from "@/generated/prisma/client";
import { PrismaPeriodePerencanaanRepository } from "@/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository";
import { describeRunIf } from "./helpers/bun-compat";
import { bukaPrismaUji, databaseUrlUji } from "./helpers/repo-db";

describeRunIf(databaseUrlUji)("periode perencanaan melalui DB", () => {
  let prisma: PrismaClient;
  let repo: PrismaPeriodePerencanaanRepository;
  const tahun = -randomInt(100000, 100000000);
  const ids: string[] = [];
  const tanggalMulai = new Date("2026-01-01");
  const tanggalSelesai = new Date("2026-06-30");
  beforeAll(() => { prisma = bukaPrismaUji(); repo = new PrismaPeriodePerencanaanRepository(prisma); });
  afterAll(async () => {
    try { await prisma.periodePerencanaan.deleteMany({ where: { id: { in: ids } } }); }
    finally { await prisma.$disconnect(); }
  });

  it("create dan lookup memetakan tanggal serta kunci tahun-semester, duplikat ditolak", async () => {
    const row = await repo.create({ id: randomUUID(), tahun, semester: 2, tanggalMulai, tanggalSelesai });
    ids.push(row.id);
    expect(row.toJSON()).toEqual(await prisma.periodePerencanaan.findUniqueOrThrow({ where: { id: row.id } }));
    expect((await repo.findById(row.id))?.toJSON()).toEqual(row.toJSON());
    expect((await repo.findByTahunSemester(tahun, 2))?.id).toBe(row.id);
    expect(await repo.findByTahunSemester(tahun, 9)).toBeNull();
    expect(await repo.findById(randomUUID())).toBeNull();
    await expect(repo.create({ id: randomUUID(), tahun, semester: 2, tanggalMulai, tanggalSelesai })).rejects.toThrow();
  });

  it("list mengurutkan tahun lalu semester dan active melewati periode final", async () => {
    // Tahun sintetis rendah menghindari ketergantungan pada periode bawaan template.
    for (const [y, semester, final] of [[tahun + 1, 1, false], [tahun, 1, true]] as const) {
      const row = await repo.create({ id: randomUUID(), tahun: y, semester, tanggalMulai, tanggalSelesai });
      ids.push(row.id);
      if (final) await prisma.periodePerencanaan.update({ where: { id: row.id }, data: { finalisasiPada: tanggalSelesai } });
    }
    const rows = (await repo.list()).filter((r) => ids.includes(r.id));
    expect(rows.map((r) => [r.tahun, r.semester])).toEqual([[tahun, 1], [tahun, 2], [tahun + 1, 1]]);
    expect((await repo.findActive())?.id).toBe(ids[0]!);
    await expect(repo.finalisasi(randomUUID(), randomUUID(), tanggalSelesai)).rejects.toThrow("sudah difinalisasi");
  });
});
