/**
 * Rekonsiliasi workbook ABK Kepka 182 dengan roster pegawai dan database.
 * Default adalah dry-run. Gunakan `--apply` untuk satu transaksi database.
 */
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import {
  applyAbkDatabaseImport,
  planAbkDatabaseImport,
} from "../src/infrastructure/abk/import-abk-database";
import { loadAbkFixture } from "../src/infrastructure/abk/load-abk-fixture";

interface CliOptions {
  apply: boolean;
  writeFixture: boolean;
}

function parseOptions(argv: string[]): CliOptions {
  const args = argv.filter((arg) => arg !== "--");
  const known = new Set(["--apply", "--dry-run", "--write-fixture"]);
  const unknown = args.filter((arg) => !known.has(arg));
  if (unknown.length > 0) {
    throw new Error(`Argumen tidak dikenal: ${unknown.join(", ")}`);
  }
  if (args.includes("--apply") && args.includes("--dry-run")) {
    throw new Error("Pilih salah satu --apply atau --dry-run.");
  }
  return {
    apply: args.includes("--apply"),
    writeFixture: args.includes("--write-fixture"),
  };
}

function printPlan(
  mode: "DRY-RUN" | "APPLY",
  plan: Awaited<ReturnType<typeof planAbkDatabaseImport>>
): void {
  console.log(`\nABK Kepka 182 — ${mode}`);
  console.table({
    "Target formasi": plan.stats.targetFormasi,
    "Target kebutuhan tahunan": plan.stats.targetKebutuhan,
    "Target penugasan": plan.stats.targetAssignments,
    "Buat formasi": plan.formasiCreates.length,
    "Perbarui formasi": plan.formasiUpdates.length,
    "Upsert kebutuhan": plan.kebutuhanUpserts.length,
    "Upsert rincian kebutuhan": plan.kebutuhanDetailUpserts.length,
    "Hapus rincian stale": plan.kebutuhanDetailDeletes.length,
    "Buat penugasan": plan.assignmentCreates.length,
    "Konflik satker dilewati": plan.stats.skippedConflicts,
    "Tugas belajar": plan.stats.tugasBelajar,
    Blocker: plan.blockers.length,
  });
  for (const warning of plan.warnings) console.warn(`PERINGATAN: ${warning}`);
  for (const blocker of plan.blockers) console.error(`BLOCKER: ${blocker}`);
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const root = process.cwd();
  const fixture = loadAbkFixture({
    workbook: join(
      root,
      "docs",
      "resources",
      "Alokasi Pegawai Menurut ABK Kepka 182 Tahun 2024.xlsx"
    ),
    roster: join(root, "prisma", "seed-data", "pegawai.json"),
    overrides: join(
      root,
      "prisma",
      "seed-data",
      "kepka-182-name-overrides.json"
    ),
  });

  if (options.writeFixture) {
    const fixturePath = join(
      root,
      "prisma",
      "seed-data",
      "kepka-182-abk.json"
    );
    writeFileSync(fixturePath, `${JSON.stringify(fixture, null, 2)}\n`);
    console.log(`Fixture audit diperbarui: ${fixturePath}`);
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL tidak diset.");
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    const plan = await planAbkDatabaseImport(prisma, fixture);
    printPlan(options.apply ? "APPLY" : "DRY-RUN", plan);
    if (!options.apply) {
      console.log("\nTidak ada perubahan database. Gunakan --apply untuk menerapkan.");
      return;
    }
    await applyAbkDatabaseImport(prisma, plan);
    console.log("\nImpor ABK selesai dalam satu transaksi.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
