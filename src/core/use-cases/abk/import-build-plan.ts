import { createHash } from "node:crypto";
import {
  JenisJabatan,
  StatusPegawai,
  StatusPengisian,
} from "@/generated/prisma/enums";
import type {
  AbkAnnualHeadcount,
  MatchedAbkDefinitif,
  MatchedAbkWorkbook,
} from "./import-types";

export interface AbkUnitSnapshot {
  id: string;
  kodeBps: string | null;
}

export interface AbkJenjangSnapshot {
  id: string;
  nama: string;
}

export interface AbkEmployeeSnapshot {
  id: string;
  nip: string;
  unitKerjaId: string;
  status: StatusPegawai;
  tmtJabatan: Date | null;
  deletedAt: Date | null;
}

export interface AbkFormasiSnapshot {
  id: string;
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  deletedAt: Date | null;
}

export interface AbkKebutuhanSnapshot {
  id: string;
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  existing: number;
}

export interface AbkAssignmentSnapshot {
  id: string;
  formasiJabatanId: string;
  pegawaiId: string;
  tglSelesai: Date | null;
}

export interface AbkKebutuhanDetailSnapshot {
  id: string;
  kebutuhanPegawaiId: string;
  jenjangJabatanId: string;
  jumlah: number;
}

export interface AbkDatabaseSnapshot {
  units: AbkUnitSnapshot[];
  jenjang: AbkJenjangSnapshot[];
  employees: AbkEmployeeSnapshot[];
  formasi: AbkFormasiSnapshot[];
  kebutuhan: AbkKebutuhanSnapshot[];
  kebutuhanDetails: AbkKebutuhanDetailSnapshot[];
  assignments: AbkAssignmentSnapshot[];
  demoEmployees: Array<{ nip: string; email: string }>;
}

export interface AbkFormasiWrite {
  id: string;
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
}

export interface AbkKebutuhanWrite {
  id: string;
  formasiJabatanId: string;
  tahun: number;
  kebutuhan: number;
  existing: number;
  jenjangJabatanId: string | null;
}

export interface AbkAssignmentWrite {
  id: string;
  formasiJabatanId: string;
  pegawaiId: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: null;
}

export interface AbkKebutuhanDetailWrite {
  id: string;
  kebutuhanPegawaiId: string;
  jenjangJabatanId: string;
  jumlah: number;
}

export interface AbkImportPlan {
  formasiCreates: AbkFormasiWrite[];
  formasiUpdates: AbkFormasiWrite[];
  kebutuhanUpserts: AbkKebutuhanWrite[];
  kebutuhanDetailUpserts: AbkKebutuhanDetailWrite[];
  kebutuhanDetailDeletes: string[];
  assignmentCreates: AbkAssignmentWrite[];
  blockers: string[];
  warnings: string[];
  stats: {
    targetFormasi: number;
    targetKebutuhan: number;
    targetAssignments: number;
    skippedConflicts: number;
    tugasBelajar: number;
  };
}

const JENJANG_SUFFIXES = [
  "Ahli Pertama",
  "Ahli Muda",
  "Ahli Madya",
  "Ahli Utama",
  "Penyelia",
  "Mahir",
  "Terampil",
  "Pemula",
] as const;

export function stableAbkUuid(namespace: string, key: string): string {
  const hex = createHash("sha256")
    .update(`kepka-182:${namespace}:${key}`)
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

export function deriveAbkJenjangName(namaJabatan: string): string | null {
  return (
    JENJANG_SUFFIXES.find((jenjang) => namaJabatan.endsWith(jenjang)) ?? null
  );
}

export function deriveAbkJenisJabatan(namaJabatan: string): JenisJabatan {
  if (namaJabatan === "Kepala BPS Provinsi") return JenisJabatan.JPT;
  if (namaJabatan === "Kepala Bagian Umum") {
    return JenisJabatan.ADMINISTRATOR;
  }
  if (
    namaJabatan === "Kepala BPS Kabupaten Kota" ||
    namaJabatan === "Kepala Subbagian Umum"
  ) {
    return JenisJabatan.PENGAWAS;
  }
  if (deriveAbkJenjangName(namaJabatan)) return JenisJabatan.FUNGSIONAL;
  return JenisJabatan.PELAKSANA;
}

function sameFormasi(
  existing: AbkFormasiSnapshot,
  desired: AbkFormasiWrite
): boolean {
  return (
    existing.satkerId === desired.satkerId &&
    existing.namaJabatan === desired.namaJabatan &&
    existing.jenisJabatan === desired.jenisJabatan &&
    existing.jenjangJabatanId === desired.jenjangJabatanId
  );
}

function kebutuhanKey(formasiId: string, tahun: number): string {
  return `${formasiId}:${tahun}`;
}

function findDesiredEmployee(
  employeeByNip: Map<string, AbkEmployeeSnapshot>,
  definitif: MatchedAbkDefinitif,
  unitId: string,
  label: string,
  blockers: string[]
): AbkEmployeeSnapshot | null {
  if (
    !definitif.nip ||
    !["EXACT", "OVERRIDE"].includes(definitif.matchStatus)
  ) {
    if (definitif.matchStatus === "UNMATCHED") {
      blockers.push(`${label}: nama belum terhubung dengan NIP.`);
    }
    return null;
  }
  const employee = employeeByNip.get(definitif.nip);
  if (!employee || employee.deletedAt) {
    blockers.push(`${label}: NIP ${definitif.nip} tidak ditemukan atau terhapus.`);
    return null;
  }
  if (employee.status !== StatusPegawai.AKTIF) {
    blockers.push(`${label}: status pegawai bukan AKTIF.`);
    return null;
  }
  if (employee.unitKerjaId !== unitId) {
    blockers.push(`${label}: satker pegawai di database tidak sesuai workbook.`);
    return null;
  }
  return employee;
}

function annualNeedsMatch(
  existing: AbkKebutuhanSnapshot | undefined,
  desired: AbkAnnualHeadcount
): boolean {
  return Boolean(
    existing &&
      existing.kebutuhan === desired.kebutuhan &&
      existing.existing === desired.existing
  );
}

export function buildAbkImportPlan(
  fixture: MatchedAbkWorkbook,
  database: AbkDatabaseSnapshot
): AbkImportPlan {
  const unitByCode = new Map(
    database.units.flatMap((unit) =>
      unit.kodeBps ? [[unit.kodeBps, unit] as const] : []
    )
  );
  const jenjangByName = new Map(database.jenjang.map((row) => [row.nama, row]));
  const employeeByNip = new Map(database.employees.map((row) => [row.nip, row]));
  const kebutuhanByKey = new Map(
    database.kebutuhan.map((row) => [
      kebutuhanKey(row.formasiJabatanId, row.tahun),
      row,
    ])
  );
  const assignmentsByEmployee = new Map<string, AbkAssignmentSnapshot[]>();
  const assignmentById = new Map(
    database.assignments.map((assignment) => [assignment.id, assignment])
  );
  for (const assignment of database.assignments) {
    const current = assignmentsByEmployee.get(assignment.pegawaiId) ?? [];
    assignmentsByEmployee.set(assignment.pegawaiId, [...current, assignment]);
  }
  const detailsByKebutuhan = new Map<string, AbkKebutuhanDetailSnapshot[]>();
  for (const detail of database.kebutuhanDetails) {
    const current = detailsByKebutuhan.get(detail.kebutuhanPegawaiId) ?? [];
    detailsByKebutuhan.set(detail.kebutuhanPegawaiId, [...current, detail]);
  }

  const formasiCreates: AbkFormasiWrite[] = [];
  const formasiUpdates: AbkFormasiWrite[] = [];
  const kebutuhanUpserts: AbkKebutuhanWrite[] = [];
  const kebutuhanDetailUpserts: AbkKebutuhanDetailWrite[] = [];
  const kebutuhanDetailDeletes: string[] = [];
  const assignmentCreates: AbkAssignmentWrite[] = [];
  const blockers: string[] = [];
  const warnings = fixture.conflicts.map(
    (row) =>
      `${row.kodeBpsSumber} baris ${row.sourceRow} ${row.namaSumber}: ` +
      `dilewati karena pegawai berada di ${row.kodeBpsPegawai}.`
  );
  if (database.demoEmployees.length > 0) {
    warnings.push(
      `Data demo aktif terdeteksi (${database.demoEmployees
        .map((row) => row.nip)
        .join(", ")}); nonaktifkan SEED_DEMO_DATA untuk peta produksi.`
    );
  }
  const plannedEmployeeIds = new Set<string>();

  for (const satker of fixture.satker) {
    const unit = unitByCode.get(satker.kodeBps);
    if (!unit) {
      blockers.push(`Satker ${satker.kodeBps} tidak ditemukan.`);
      continue;
    }

    for (const position of satker.jabatan) {
      const candidates = database.formasi.filter(
        (row) =>
          !row.deletedAt &&
          row.satkerId === unit.id &&
          row.namaJabatan === position.nama
      );
      if (candidates.length > 1) {
        blockers.push(
          `Formasi ${satker.kodeBps}/${position.nama} duplikat di database.`
        );
        continue;
      }

      const jenjangName = deriveAbkJenjangName(position.nama);
      const jenjang = jenjangName ? jenjangByName.get(jenjangName) : null;
      if (jenjangName && !jenjang) {
        blockers.push(`Jenjang ${jenjangName} tidak ditemukan.`);
        continue;
      }
      const existingFormasi = candidates[0];
      const formasiId =
        existingFormasi?.id ??
        stableAbkUuid("formasi", `${satker.kodeBps}:${position.nama}`);
      const desiredFormasi: AbkFormasiWrite = {
        id: formasiId,
        satkerId: unit.id,
        namaJabatan: position.nama,
        jenisJabatan: deriveAbkJenisJabatan(position.nama),
        jenjangJabatanId: jenjang?.id ?? null,
      };
      if (!existingFormasi) formasiCreates.push(desiredFormasi);
      else if (!sameFormasi(existingFormasi, desiredFormasi)) {
        formasiUpdates.push(desiredFormasi);
      }

      for (const annual of position.tahun) {
        const existing = kebutuhanByKey.get(kebutuhanKey(formasiId, annual.tahun));
        const kebutuhanId =
          existing?.id ??
          stableAbkUuid(
            "kebutuhan",
            `${satker.kodeBps}:${annual.tahun}:${position.nama}`
          );
        if (!annualNeedsMatch(existing, annual)) {
          kebutuhanUpserts.push({
            id: kebutuhanId,
            formasiJabatanId: formasiId,
            tahun: annual.tahun,
            kebutuhan: annual.kebutuhan,
            existing: annual.existing,
            jenjangJabatanId: jenjang?.id ?? null,
          });
        }

        const existingDetails = detailsByKebutuhan.get(kebutuhanId) ?? [];
        if (jenjang) {
          const desiredDetail = existingDetails.find(
            (detail) => detail.jenjangJabatanId === jenjang.id
          );
          if (!desiredDetail || desiredDetail.jumlah !== annual.kebutuhan) {
            kebutuhanDetailUpserts.push({
              id:
                desiredDetail?.id ??
                stableAbkUuid(
                  "kebutuhan-detail",
                  `${kebutuhanId}:${jenjang.id}`
                ),
              kebutuhanPegawaiId: kebutuhanId,
              jenjangJabatanId: jenjang.id,
              jumlah: annual.kebutuhan,
            });
          }
          kebutuhanDetailDeletes.push(
            ...existingDetails
              .filter((detail) => detail.jenjangJabatanId !== jenjang.id)
              .map((detail) => detail.id)
          );
        } else {
          kebutuhanDetailDeletes.push(
            ...existingDetails.map((detail) => detail.id)
          );
        }
      }

      for (const definitif of position.definitif) {
        const label = `${satker.kodeBps} baris ${definitif.sourceRow} ${definitif.namaSumber}`;
        const employee = findDesiredEmployee(
          employeeByNip,
          definitif,
          unit.id,
          label,
          blockers
        );
        if (!employee) continue;
        if (plannedEmployeeIds.has(employee.id)) {
          blockers.push(`${label}: pegawai muncul pada lebih dari satu formasi.`);
          continue;
        }
        plannedEmployeeIds.add(employee.id);

        const allAssignments = assignmentsByEmployee.get(employee.id) ?? [];
        const active = allAssignments.filter((row) => row.tglSelesai === null);
        const otherActive = active.filter(
          (row) => row.formasiJabatanId !== formasiId
        );
        if (otherActive.length > 0) {
          blockers.push(`${label}: pegawai memiliki penugasan aktif lain.`);
          continue;
        }
        if (active.some((row) => row.formasiJabatanId === formasiId)) continue;
        const assignmentId = stableAbkUuid(
          "assignment",
          `${definitif.nip}:${satker.kodeBps}:${position.nama}`
        );
        const historicalDeterministic = assignmentById.get(assignmentId);
        if (historicalDeterministic) {
          blockers.push(
            `${label}: ID penugasan impor sudah ada sebagai riwayat tertutup; ` +
              "riwayat tidak dibuka atau ditimpa."
          );
          continue;
        }
        assignmentCreates.push({
          id: assignmentId,
          formasiJabatanId: formasiId,
          pegawaiId: employee.id,
          statusPengisian: StatusPengisian.DEFINITIF,
          tglMulai: employee.tmtJabatan,
          tglSelesai: null,
        });
      }
    }

    for (const outside of satker.diLuarFormasi) {
      for (const definitif of outside.definitif) {
        findDesiredEmployee(
          employeeByNip,
          definitif,
          unit.id,
          `${satker.kodeBps} baris ${definitif.sourceRow} ${definitif.namaSumber}`,
          blockers
        );
      }
    }
  }

  return {
    formasiCreates,
    formasiUpdates,
    kebutuhanUpserts,
    kebutuhanDetailUpserts,
    kebutuhanDetailDeletes,
    assignmentCreates,
    blockers,
    warnings,
    stats: {
      targetFormasi: fixture.satker.reduce(
        (total, row) => total + row.jabatan.length,
        0
      ),
      targetKebutuhan: fixture.satker.reduce(
        (total, row) =>
          total + row.jabatan.reduce((sum, position) => sum + position.tahun.length, 0),
        0
      ),
      targetAssignments: fixture.satker.reduce(
        (total, row) =>
          total +
          row.jabatan.reduce(
            (sum, position) =>
              sum +
              position.definitif.filter((person) =>
                ["EXACT", "OVERRIDE"].includes(person.matchStatus)
              ).length,
            0
          ),
        0
      ),
      skippedConflicts: fixture.conflicts.length,
      tugasBelajar: fixture.satker.reduce(
        (total, row) =>
          total +
          row.diLuarFormasi.reduce(
            (sum, outside) => sum + outside.definitif.length,
            0
          ),
        0
      ),
    },
  };
}
