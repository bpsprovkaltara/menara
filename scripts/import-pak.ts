/** Audited PAK workbook importer. Dry-run is the default. */
import "dotenv/config";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { parsePakWorkbookFile } from "../src/infrastructure/pak/parse-pak-workbook";
import {
  applyPakDatabaseImport,
  planPakDatabaseImport,
  sha256File,
} from "../src/infrastructure/pak/import-pak-database";
import { seedDataPath } from "../prisma/seed-data-path";

interface CliOptions {
  apply: boolean;
  workbook: string;
}

function parseOptions(argv: string[]): CliOptions {
  const args = argv.filter((arg) => arg !== "--");
  const apply = args.includes("--apply");
  const dryRun = args.includes("--dry-run");
  if (apply && dryRun) throw new Error("Pilih salah satu --apply atau --dry-run.");

  const pathIndex = args.indexOf("--file");
  const workbook =
    pathIndex >= 0
      ? args[pathIndex + 1]
      : seedDataPath("Proyeksi PAK.xlsx").path;
  const consumed = new Set([
    "--apply",
    "--dry-run",
    ...(pathIndex >= 0 ? ["--file", args[pathIndex + 1]] : []),
  ]);
  const unknown = args.filter((arg) => !consumed.has(arg));
  if (!workbook) throw new Error("--file membutuhkan path workbook.");
  if (unknown.length > 0) {
    throw new Error(`Argumen tidak dikenal: ${unknown.join(", ")}`);
  }
  return { apply, workbook: resolve(workbook) };
}

function printPlan(
  mode: "DRY-RUN" | "APPLY",
  plan: Awaited<ReturnType<typeof planPakDatabaseImport>>
): void {
  console.log(`\nProyeksi PAK — ${mode}`);
  console.table({
    "Baris pegawai": plan.parsed.stats.employeeRows,
    "Anchor numerik": plan.parsed.stats.validAnchors,
    "Buat anchor": plan.core.stats.creates,
    "Sudah sama": plan.core.stats.unchanged,
    Konflik: plan.core.stats.conflicts,
    Ditolak: plan.core.stats.rejected,
    "Isu workbook": plan.parsed.issues.length,
    "Referensi bulan": plan.parsed.references.bulan.length,
    "Referensi jenjang": plan.parsed.references.jafung.length,
    "Referensi SKP": plan.parsed.references.nilaiSkp.length,
    "Referensi AKF": plan.parsed.references.akFungsional.length,
  });
  if (plan.existingBatch) {
    console.log(`Batch file sudah ada dengan status ${plan.existingBatch.status}.`);
  }
  console.log("Detail anomali disimpan pada report batch saat --apply; NIP tidak dicetak.");
}

async function main(): Promise<void> {
  const options = parseOptions(process.argv.slice(2));
  const parsed = parsePakWorkbookFile(options.workbook);
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL tidak diset.");

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    const plan = await planPakDatabaseImport(
      prisma,
      parsed,
      sha256File(options.workbook)
    );
    printPlan(options.apply ? "APPLY" : "DRY-RUN", plan);
    if (!options.apply) {
      console.log("Tidak ada perubahan database. Gunakan --apply untuk menerapkan.");
      return;
    }
    const result = await applyPakDatabaseImport(prisma, plan);
    console.log(
      result.alreadyApplied
        ? "File ini sudah pernah diterapkan; database tidak berubah."
        : `Impor selesai: ${result.imported} anchor dibuat dalam satu transaksi.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
