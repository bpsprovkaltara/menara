import { prisma } from "@/infrastructure/database/prisma/client";
import { parsePakWorkbookBuffer } from "@/infrastructure/pak/parse-pak-workbook";
import {
  applyPakDatabaseImport,
  planPakDatabaseImport,
  type PakDatabaseImportPlan,
} from "@/infrastructure/pak/import-pak-database";
import { maskSensitiveImportValue, type ImportFilePayload } from "../_shared";

export interface PakImportPreview {
  kind: "PAK";
  fileName: string;
  summary: {
    employeeRows: number;
    validAnchors: number;
    creates: number;
    unchanged: number;
    conflicts: number;
    rejected: number;
    workbookIssues: number;
    existingBatchStatus: string | null;
  };
  warnings: unknown[];
  blockers: unknown[];
  conflicts: unknown[];
  rejected: unknown[];
  canApply: boolean;
}

function hasBlockingConflict(plan: PakDatabaseImportPlan): boolean {
  return plan.core.conflicts.length > 0 || plan.core.rejected.length > 0;
}

export async function buildPakUploadPlan(
  payload: ImportFilePayload
): Promise<{ preview: PakImportPreview; plan: PakDatabaseImportPlan }> {
  const parsed = parsePakWorkbookBuffer(payload.buffer, payload.fileName);
  const plan = await planPakDatabaseImport(prisma, parsed, payload.sha256);
  const blocking = hasBlockingConflict(plan);
  const preview: PakImportPreview = {
    kind: "PAK",
    fileName: payload.fileName,
    summary: {
      employeeRows: plan.parsed.stats.employeeRows,
      validAnchors: plan.parsed.stats.validAnchors,
      creates: plan.core.stats.creates,
      unchanged: plan.core.stats.unchanged,
      conflicts: plan.core.stats.conflicts,
      rejected: plan.core.stats.rejected,
      workbookIssues: plan.parsed.issues.length,
      existingBatchStatus: plan.existingBatch?.status ?? null,
    },
    warnings: maskSensitiveImportValue(plan.parsed.issues) as unknown[],
    blockers: blocking
      ? (maskSensitiveImportValue([
          ...plan.core.conflicts,
          ...plan.core.rejected,
        ]) as unknown[])
      : [],
    conflicts: maskSensitiveImportValue(plan.core.conflicts) as unknown[],
    rejected: maskSensitiveImportValue(plan.core.rejected) as unknown[],
    canApply: !blocking,
  };
  return { preview, plan };
}

export async function applyPakUploadPlan(
  plan: PakDatabaseImportPlan,
  createdBy?: string | null
) {
  return applyPakDatabaseImport(prisma, plan, createdBy);
}
