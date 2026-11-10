import { createHash } from "node:crypto";
import { ConflictError, ValidationError } from "@/core/errors/domain-error";
import { readAbkNameMappings } from "@/infrastructure/abk/read-name-mappings";
import { prisma } from "@/infrastructure/database/prisma/client";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { parseAbkWorkbookBuffer } from "@/infrastructure/abk/parse-abk-workbook";
import {
  readAbkDatabaseSnapshot,
  writeAbkDatabaseImport,
} from "@/infrastructure/abk/import-abk-database";
import {
  matchAbkEmployees,
  normalizeAbkPersonName,
  type AbkEmployeeRosterRow,
} from "@/core/use-cases/abk/import-match-employees";
import { buildAbkImportPlan } from "@/core/use-cases/abk/import-build-plan";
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

async function loadRoster(db: Prisma.TransactionClient): Promise<AbkEmployeeRosterRow[]> {
  const rows = await db.pegawai.findMany({
    where: { deletedAt: null, status: "AKTIF", unitKerja: { deletedAt: null } },
    orderBy: { nip: "asc" },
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
  db: Prisma.TransactionClient = prisma,
) {
  const parsed = parseAbkWorkbookBuffer(payload.buffer, payload.fileName);
  const mappings = await readAbkNameMappings(db, parsed);
  const sourceNames = new Set(parsed.satker.flatMap((satker) =>
    [...satker.jabatan, ...satker.diLuarFormasi].flatMap((position) =>
      position.definitif.map((person) => normalizeAbkPersonName(person.namaSumber)))));
  const mappedNips = new Set(mappings.overrides.map((row) => row.nip));
  const roster = (await loadRoster(db)).filter((row) =>
    mappedNips.has(row.nip) || sourceNames.has(normalizeAbkPersonName(row.nama ?? "")));
  const matched = matchAbkEmployees(parsed, roster, mappings.overrides);
  const baseline = await readAbkDatabaseSnapshot(db, matched);
  const plan = buildAbkImportPlan(matched, baseline);
  const planDigest = createHash("sha256").update(JSON.stringify(
    { file: payload.sha256, mappings: mappings.digest, roster, baseline, plan },
    (_key, value: unknown) => Array.isArray(value)
      ? value.toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b), "en"))
      : value,
  )).digest("hex");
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
  return { preview, plan };
}

export async function applyAbkUploadPlan(
  payload: ImportFilePayload,
  expectedDigest: unknown,
  db: PrismaClient = prisma,
): Promise<AbkImportPreview> {
  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(610056::bigint)`;
      // Protect rows AND absent targets from every correction path. READ COMMITTED
      // takes the rebuild's snapshot after these locks, including after a wait.
      await tx.$executeRaw`LOCK TABLE unit_kerja, jenjang_jabatan, jabatan, jabatan_alias,
        pegawai, abk_name_mapping, formasi_jabatan, kebutuhan_pegawai,
        kebutuhan_pegawai_detail, penugasan_jabatan IN SHARE ROW EXCLUSIVE MODE`;
      let current;
      try {
        current = await buildAbkUploadPlan(payload, tx);
      } catch (error) {
        if (error instanceof ValidationError) {
          throw new ConflictError("Data atau pemetaan berubah. Buat preview baru sebelum menerapkan ABK.");
        }
        throw error;
      }
      if (expectedDigest !== current.preview.planDigest) {
        throw new ConflictError("Data atau berkas berubah. Buat preview baru sebelum menerapkan ABK.");
      }
      if (!current.preview.canApply) {
        throw new ValidationError("Impor ABK masih memiliki blocker.", current.preview.blockers);
      }
      await writeAbkDatabaseImport(tx, current.plan);
      return current.preview;
    }, { isolationLevel: "ReadCommitted", timeout: 30_000 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError &&
      (["P2002", "P2034"].includes(error.code) ||
        (error.code === "P2010" && ["40001", "40P01", "55P03"].includes(String(error.meta?.code))))) {
      throw new ConflictError("Data berubah bersamaan. Buat preview baru sebelum menerapkan ABK.");
    }
    throw error;
  }
}
