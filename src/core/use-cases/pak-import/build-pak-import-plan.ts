import { createHash } from "node:crypto";
import type { PakImportDataset } from "./import-types";

export interface PakImportEmployeeSnapshot {
  id: string;
  nip: string;
  golonganId: string | null;
  deletedAt: Date | null;
}

export interface PakImportPenetapanSnapshot {
  id: string;
  pegawaiId: string;
  golonganId: string | null;
  tanggalPak: Date;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  bahanDinilai: string | null;
}

export interface PakImportDatabaseSnapshot {
  employees: PakImportEmployeeSnapshot[];
  penetapanPak: PakImportPenetapanSnapshot[];
}

export interface PakImportPenetapanWrite {
  id: string;
  pegawaiId: string;
  golonganId: string | null;
  tanggalPak: Date;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  bahanDinilai: string;
}

export type PakImportConflictCode =
  | "DUPLICATE_DATABASE_NIP"
  | "MANUAL_PAK_CONFLICT"
  | "IMPORTED_PAK_DRIFT";

export interface PakImportConflict {
  code: PakImportConflictCode;
  nip: string;
  sourceRow: number;
  message: string;
}

export type PakImportRejectionCode =
  | "DUPLICATE_SOURCE_NIP"
  | "INVALID_NIP"
  | "INVALID_LATEST_AK"
  | "EMPLOYEE_NOT_FOUND"
  | "EMPLOYEE_DELETED";

export interface PakImportRejection {
  code: PakImportRejectionCode;
  nip: string;
  sourceRow: number;
  message: string;
}

export interface PakImportPlan {
  penetapanPakCreates: PakImportPenetapanWrite[];
  conflicts: PakImportConflict[];
  rejected: PakImportRejection[];
  stats: {
    sourceRows: number;
    creates: number;
    unchanged: number;
    conflicts: number;
    rejected: number;
  };
}

interface PlanAccumulator {
  creates: PakImportPenetapanWrite[];
  conflicts: PakImportConflict[];
  rejected: PakImportRejection[];
  unchanged: number;
}

export function stablePakImportUuid(namespace: string, key: string): string {
  const hex = createHash("sha256")
    .update(`pak-import:${namespace}:${key}`)
    .digest("hex");
  const variant = (Number.parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80;
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `${variant.toString(16).padStart(2, "0")}${hex.slice(18, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

function sameDate(a: Date, b: Date): boolean {
  return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
}

function sameImportedAnchor(
  existing: PakImportPenetapanSnapshot,
  desired: PakImportPenetapanWrite
): boolean {
  // Deskripsi memuat nama file; mengganti nama tidak mengubah identitas anchor.
  return (
    existing.id === desired.id &&
    existing.pegawaiId === desired.pegawaiId &&
    sameDate(existing.tanggalPak, desired.tanggalPak) &&
    existing.nilaiPakLama === desired.nilaiPakLama &&
    existing.nilaiAkIntegrasi === desired.nilaiAkIntegrasi
  );
}

function desiredAnchor(
  dataset: PakImportDataset,
  employee: PakImportEmployeeSnapshot,
  anchor: PakImportDataset["anchors"][number]
): PakImportPenetapanWrite {
  const tahun = dataset.source.anchorYear;
  return {
    id: stablePakImportUuid("penetapan-pak", `${tahun}:${anchor.nip}`),
    pegawaiId: employee.id,
    golonganId: employee.golonganId,
    tanggalPak: new Date(Date.UTC(tahun, 11, 31)),
    nilaiPakLama: anchor.nilaiPakTerbaru,
    nilaiAkIntegrasi: 0,
    bahanDinilai: `Impor ${dataset.source.workbook} — Nilai PAK ${tahun}`,
  };
}

function appendRejected(
  state: PlanAccumulator,
  rejection: PakImportRejection
): PlanAccumulator {
  return { ...state, rejected: [...state.rejected, rejection] };
}

function appendConflict(
  state: PlanAccumulator,
  conflict: PakImportConflict
): PlanAccumulator {
  return { ...state, conflicts: [...state.conflicts, conflict] };
}

export function buildPakImportPlan(
  dataset: PakImportDataset,
  database: PakImportDatabaseSnapshot
): PakImportPlan {
  if (!Number.isInteger(dataset.source.anchorYear)) {
    throw new Error("anchorYear harus berupa tahun bulat.");
  }

  const sourceNipCounts = dataset.anchors.reduce(
    (counts, row) =>
      new Map(counts).set(row.nip, (counts.get(row.nip) ?? 0) + 1),
    new Map<string, number>()
  );
  const employeesByNip = database.employees.reduce((groups, row) => {
    const current = groups.get(row.nip) ?? [];
    return new Map(groups).set(row.nip, [...current, row]);
  }, new Map<string, PakImportEmployeeSnapshot[]>());
  const penetapanByEmployee = database.penetapanPak.reduce((groups, row) => {
    const current = groups.get(row.pegawaiId) ?? [];
    return new Map(groups).set(row.pegawaiId, [...current, row]);
  }, new Map<string, PakImportPenetapanSnapshot[]>());

  const accumulated = dataset.anchors.reduce<PlanAccumulator>(
    (state, anchor) => {
      if ((sourceNipCounts.get(anchor.nip) ?? 0) > 1) {
        return appendRejected(state, {
          code: "DUPLICATE_SOURCE_NIP",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: `NIP ${anchor.nip} muncul lebih dari satu kali pada sumber impor.`,
        });
      }
      if (!/^\d{18}$/.test(anchor.nip)) {
        return appendRejected(state, {
          code: "INVALID_NIP",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: "NIP sumber harus berisi tepat 18 digit.",
        });
      }
      if (!Number.isFinite(anchor.nilaiPakTerbaru) || anchor.nilaiPakTerbaru < 0) {
        return appendRejected(state, {
          code: "INVALID_LATEST_AK",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: "Nilai PAK terbaru harus berupa angka non-negatif.",
        });
      }

      const employees = employeesByNip.get(anchor.nip) ?? [];
      if (employees.length === 0) {
        return appendRejected(state, {
          code: "EMPLOYEE_NOT_FOUND",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: `Pegawai dengan NIP ${anchor.nip} tidak ditemukan.`,
        });
      }
      if (employees.length > 1) {
        return appendConflict(state, {
          code: "DUPLICATE_DATABASE_NIP",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: `Database memiliki lebih dari satu pegawai dengan NIP ${anchor.nip}.`,
        });
      }

      const employee = employees[0];
      if (employee.deletedAt !== null) {
        return appendRejected(state, {
          code: "EMPLOYEE_DELETED",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: `Pegawai dengan NIP ${anchor.nip} sudah dihapus.`,
        });
      }

      const desired = desiredAnchor(dataset, employee, anchor);
      const existingRows = penetapanByEmployee.get(employee.id) ?? [];
      const deterministic = existingRows.find((row) => row.id === desired.id);
      if (deterministic) {
        return sameImportedAnchor(deterministic, desired)
          ? { ...state, unchanged: state.unchanged + 1 }
          : appendConflict(state, {
              code: "IMPORTED_PAK_DRIFT",
              nip: anchor.nip,
              sourceRow: anchor.sourceRow,
              message: `Anchor impor deterministik untuk NIP ${anchor.nip} berbeda dari sumber.`,
            });
      }

      const manualConflict = existingRows.find(
        (row) =>
          row.id !== desired.id && row.tanggalPak.getTime() >= desired.tanggalPak.getTime()
      );
      if (manualConflict) {
        return appendConflict(state, {
          code: "MANUAL_PAK_CONFLICT",
          nip: anchor.nip,
          sourceRow: anchor.sourceRow,
          message: `Penetapan PAK manual untuk NIP ${anchor.nip} pada ${desired.tanggalPak
            .toISOString()
            .slice(0, 10)} dipertahankan.`,
        });
      }

      return { ...state, creates: [...state.creates, desired] };
    },
    { creates: [], conflicts: [], rejected: [], unchanged: 0 }
  );

  return {
    penetapanPakCreates: accumulated.creates,
    conflicts: accumulated.conflicts,
    rejected: accumulated.rejected,
    stats: {
      sourceRows: dataset.anchors.length,
      creates: accumulated.creates.length,
      unchanged: accumulated.unchanged,
      conflicts: accumulated.conflicts.length,
      rejected: accumulated.rejected.length,
    },
  };
}
