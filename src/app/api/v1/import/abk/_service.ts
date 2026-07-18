import { prisma } from "@/infrastructure/database/prisma/client";
import { parseAbkWorkbookBuffer } from "@/infrastructure/abk/parse-abk-workbook";
import {
  applyAbkDatabaseImport,
  planAbkDatabaseImport,
} from "@/infrastructure/abk/import-abk-database";
import {
  matchAbkEmployees,
  type AbkEmployeeRosterRow,
  type AbkNameOverride,
} from "@/core/use-cases/abk/import-match-employees";
import type { AbkImportPlan } from "@/core/use-cases/abk/import-build-plan";
import overrides from "../../../../../../prisma/seed-data/kepka-182-name-overrides.json";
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

async function loadRoster(): Promise<AbkEmployeeRosterRow[]> {
  const rows = await prisma.pegawai.findMany({
    where: { deletedAt: null },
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
  payload: ImportFilePayload
): Promise<{ preview: AbkImportPreview; plan: AbkImportPlan }> {
  const parsed = parseAbkWorkbookBuffer(payload.buffer, payload.fileName);
  const matched = matchAbkEmployees(
    parsed,
    await loadRoster(),
    overrides as AbkNameOverride[]
  );
  const plan = await planAbkDatabaseImport(prisma, matched);
  const preview: AbkImportPreview = {
    kind: "ABK",
    fileName: payload.fileName,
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
  return { preview, plan };
}

export async function applyAbkUploadPlan(plan: AbkImportPlan): Promise<void> {
  await applyAbkDatabaseImport(prisma, plan);
}
