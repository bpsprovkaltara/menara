import { createHash } from "node:crypto";
import { ConflictError } from "@/core/errors/domain-error";
import { readAbkNameMappings } from "@/infrastructure/abk/read-name-mappings";
import { prisma } from "@/infrastructure/database/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";
import { parseAbkWorkbookBuffer } from "@/infrastructure/abk/parse-abk-workbook";
import {
  applyAbkDatabaseImport,
  planAbkDatabaseImport,
} from "@/infrastructure/abk/import-abk-database";
import {
  matchAbkEmployees,
  type AbkEmployeeRosterRow,
} from "@/core/use-cases/abk/import-match-employees";
import type { AbkImportPlan } from "@/core/use-cases/abk/import-build-plan";
import type { ParsedAbkWorkbook } from "@/core/use-cases/abk/import-types";
import { maskSensitiveImportValue, type ImportFilePayload } from "../_shared";

const KODE_BPS_TO_WILAYAH: Record<string, string> = {
  "6500": "Prov. Kalimantan Utara",
  "6501": "Kab. Malinau",
  "6502": "Kab. Bulungan",
  "6503": "Kab. Tana Tidung",
  "6504": "Kab. Nunukan",
  "6571": "Kota Tarakan",
};

export interface AbkImportPreview {
  kind: "ABK";
  fileName: string;
  planDigest: string;
  summary: {
    targetFormasi: number;
    targetKebutuhan: number;
    targetAssignments: number;
    createFormasi: number;
    updateFormasi: number;
    upsertKebutuhan: number;
    createAssignments: number;
    exactMatches: number;
    overrideMatches: number;
    satkerConflicts: number;
    unmatched: number;
    blockers: number;
  };
  warnings: unknown[];
  blockers: unknown[];
  conflicts: unknown[];
  rejected: unknown[];
  canApply: boolean;
}

async function loadRoster(db: PrismaClient): Promise<AbkEmployeeRosterRow[]> {
  const rows = await db.pegawai.findMany({
    where: { deletedAt: null, status: "AKTIF", unitKerja: { deletedAt: null } },
    select: {
      nip: true,
      namaLengkap: true,
      unitKerja: { select: { kodeBps: true } },
    },
  });

  return rows.map((row) => ({
    nip: row.nip,
    nama: row.namaLengkap,
    wilayah: row.unitKerja.kodeBps
      ? KODE_BPS_TO_WILAYAH[row.unitKerja.kodeBps] ?? null
      : null,
  }));
}

export async function buildAbkUploadPlan(
  payload: ImportFilePayload,
  db: PrismaClient = prisma,
): Promise<{ preview: AbkImportPreview; plan: AbkImportPlan; parsed: ParsedAbkWorkbook; mappingDigest: string }> {
  const parsed = parseAbkWorkbookBuffer(payload.buffer, payload.fileName);
  const mappings = await readAbkNameMappings(db, parsed);
  const matched = matchAbkEmployees(
    parsed,
    await loadRoster(db),
    mappings.overrides
  );
  const plan = await planAbkDatabaseImport(db, matched);
  const planDigest = createHash("sha256").update(JSON.stringify({ file: payload.sha256, mappings: mappings.digest, plan })).digest("hex");
  const preview: AbkImportPreview = {
    kind: "ABK",
    fileName: payload.fileName,
    planDigest,
    summary: {
      targetFormasi: plan.stats.targetFormasi,
      targetKebutuhan: plan.stats.targetKebutuhan,
      targetAssignments: plan.stats.targetAssignments,
      createFormasi: plan.formasiCreates.length,
      updateFormasi: plan.formasiUpdates.length,
      upsertKebutuhan: plan.kebutuhanUpserts.length,
      createAssignments: plan.assignmentCreates.length,
      exactMatches: matched.stats.exact,
      overrideMatches: matched.stats.override,
      satkerConflicts: matched.stats.satkerConflict,
      unmatched: matched.stats.unmatched,
      blockers: plan.blockers.length,
    },
    warnings: maskSensitiveImportValue(plan.warnings) as unknown[],
    blockers: maskSensitiveImportValue(plan.blockers) as unknown[],
    conflicts: maskSensitiveImportValue(matched.conflicts) as unknown[],
    rejected: [],
    canApply: plan.blockers.length === 0,
  };
  return { preview, plan, parsed, mappingDigest: mappings.digest };
}

export async function applyAbkUploadPlan(
  plan: AbkImportPlan,
  parsed: ParsedAbkWorkbook,
  mappingDigest: string,
  db: PrismaClient = prisma,
): Promise<void> {
  await applyAbkDatabaseImport(db, plan, async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(610056::bigint)`;
    const current = await readAbkNameMappings(tx, parsed);
    if (current.digest !== mappingDigest) throw new ConflictError("Pemetaan berubah setelah preview. Buat preview baru.");
  });
}
