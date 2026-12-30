import { createHash, randomUUID } from "node:crypto";
import * as XLSX from "@e965/xlsx";
import {
  ChangeAction,
  AuditAction,
  JenisGolongan,
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";
import type {
  PegawaiSyncInputRow,
  PegawaiOutboxTx,
} from "@/core/services/pegawai-change-log";
import { ConflictError, ValidationError } from "@/core/errors/domain-error";
import { recordPegawaiChanges } from "@/core/services/pegawai-change-log";
import type { PasswordHasher } from "@/core/ports/PasswordHasher";
import {
  hashKataSandiAcak,
  sediakanAkunPegawai,
  type PegawaiAkunRef,
  type PenyediaanAkunTx,
} from "@/core/use-cases/pegawai/SediakanAkunPegawai";
import { deriveJenjang, deriveJenisJabatan, kandidatNamaJabatan, normalisasiAlias } from "@/shared/utils/jabatan";

const WILAYAH_KE_KODE_BPS: Record<string, string> = {
  "Prov. Kalimantan Utara": "6500",
  "Kab. Malinau": "6501",
  "Kab. Bulungan": "6502",
  "Kab. Tana Tidung": "6503",
  "Kab. Nunukan": "6504",
  "Kota Tarakan": "6571",
};

const HEADER_ALIASES = {
  nipBps: ["nipbps"],
  nip: ["nip"],
  nama: ["nama", "namalengkap"],
  kodeOrg: ["kodeorg"],
  jabatan: ["jabatan"],
  jabatanPenugasan: ["jabatanpenugasan", "penugasan", "tugaspenugasan"],
  wilayah: ["wilayah"],
  tmtJabatan: ["tmtjab", "tmtjabatan"],
  golongan: ["golakhir", "golongan", "gol"],
  tmtGolongan: ["tmtgol", "tmtgolongan"],
  status: ["status"],
  pendidikan: ["pendsk", "pendidikan", "pendidikanterakhir"],
  tglIjazah: ["tglijazah", "tanggalijazah"],
  tmtCpns: ["tmtcpns"],
  tempatLahir: ["tempatlahir"],
  tanggalLahir: ["tgllahir", "tanggallahir"],
  jenisKelamin: ["jeniskelamin", "jk"],
  agama: ["agama"],
  username: ["username"],
} as const;

type PegawaiUpsertData = {
  unitKerjaId: string;
  atasanId: string | null;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  username: string | null;
  jabatan: string;
  jabatanPenugasan: string | null;
  jabatanId?: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  golongan: string;
  golonganId: string | null;
  eselon: string | null;
  role: OrganizationRole;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  tempatLahir: string | null;
  tanggalLahir: Date | null;
  jenisKelamin: JenisKelamin | null;
  agama: string | null;
  alamatAsal: string | null;
  pendidikanTerakhir: string | null;
  tglIjazah: Date | null;
  tmtCpns: Date | null;
  tmtGolongan: Date | null;
  tmtJabatan: Date | null;
  tanggalMasuk: Date;
  foto: string | null;
};

type PegawaiUpdateData = Partial<
  Omit<
    PegawaiUpsertData,
    | "kinaraUserId"
    | "atasanId"
    | "email"
    | "nomorHp"
    | "eselon"
    | "alamatAsal"
    | "tanggalMasuk"
    | "foto"
  >
>;

export type PegawaiSyncMode = "SAFE_MERGE" | "FULL_SNAPSHOT";

export type NormalizedRosterRow = {
  rowNumber: number;
  nipBps: string | null;
  nip: string;
  nama: string;
  kodeOrg: string | null;
  jabatan: string;
  jabatanPenugasan: string | null;
  wilayah: string | null;
  tmtJabatan: Date | null;
  golongan: string;
  tmtGolongan: Date | null;
  statusKepegawaian: StatusKepegawaian | null;
  pendidikan: string | null;
  tglIjazah: Date | null;
  tmtCpns: Date | null;
  tempatLahir: string | null;
  tanggalLahir: Date | null;
  jenisKelamin: JenisKelamin | null;
  agama: string | null;
  username: string | null;
};

export type ExistingPegawaiSnapshot = {
  id?: string;
  nip: string;
  email: string;
  status: StatusPegawai;
  deletedAt?: Date | null;
  updatedAt?: Date;
  userAkun?: { id: string; isActive: boolean; updatedAt?: Date } | null;
  current?: PegawaiUpdateData;
};

export type PegawaiSyncReferences = {
  unitByKodeBps: Map<string, string>;
  golonganByKode: Map<string, string>;
  jenjangByNama: Map<string, string>;
  jabatanByNama?: Map<string, string>;
  jabatanByAlias?: Map<string, string>;
};

export type PegawaiSyncPlanRecord =
  | { nip: string; action: "create"; data: PegawaiUpsertData }
  | {
      nip: string;
      action: "update" | "reactivate";
      data: PegawaiUpdateData;
    };

export type PegawaiSyncPlan = {
  mode: PegawaiSyncMode;
  totalRows: number;
  records: PegawaiSyncPlanRecord[];
  unchangedNips: string[];
  baselineVersions: Array<{
    nip: string;
    updatedAt: string;
    accountUpdatedAt: string | null;
    accountIsActive: boolean | null;
  }>;
  deactivateNips: string[];
  deactivateUserIds: string[];
  warnings: string[];
};

export type PegawaiSyncResult = {
  processedRows: number;
  created: number;
  updated: number;
  unchanged: number;
  reactivated: number;
  deactivated: number;
  accountDeactivations: number;
  accountsCreated: number;
  /** Pegawai tersimpan tanpa akun karena emailnya dipakai akun lain. */
  accountEmailConflicts: string[];
  /** Pegawai layak yang akunnya nonaktif atau terhapus; akunnya tidak diubah. */
  accountsNeedingReview: string[];
  warnings: string[];
};

export type PegawaiSyncSummary = Omit<
  PegawaiSyncResult,
  | "warnings"
  | "deactivated"
  | "accountsCreated"
  | "accountEmailConflicts"
  | "accountsNeedingReview"
> & {
  employeeDeactivations: number;
};

export type PegawaiSyncPreview = {
  kind: "PEGAWAI";
  fileName: string;
  fileSha256: string;
  planDigest: string;
  mode: PegawaiSyncMode;
  summary: PegawaiSyncSummary;
  warnings: string[];
  blockers: string[];
  conflicts: string[];
  rejected: string[];
  canApply: boolean;
};

export class PegawaiSyncValidationError extends ValidationError {
  constructor(public readonly issues: string[]) {
    super(
      "Validasi file gagal.",
      issues.map((issue) =>
        issue.replace(/\d{18}/g, (nip) => `${"*".repeat(14)}${nip.slice(-4)}`)
      )
    );
    this.name = "PegawaiSyncValidationError";
  }
}

function normalizeKey(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function text(value: unknown): string | null {
  const clean = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > 0 ? clean : null;
}

function requiredText(
  row: Record<string, unknown>,
  key: keyof typeof HEADER_ALIASES,
  rowNumber: number
): string {
  const value = optionalText(row, key);
  if (!value) {
    throw new PegawaiSyncValidationError([
      `Baris ${rowNumber}: kolom ${key} wajib diisi.`,
    ]);
  }
  return value;
}

function optionalText(
  row: Record<string, unknown>,
  key: keyof typeof HEADER_ALIASES
): string | null {
  return text(rosterValue(row, key));
}

function rosterValue(
  row: Record<string, unknown>,
  key: keyof typeof HEADER_ALIASES
): unknown {
  const found = Object.entries(row).find(([header]) =>
    HEADER_ALIASES[key].includes(normalizeKey(header) as never)
  );
  return found?.[1];
}

export function parseRosterDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    const parsed = XLSX.SSF.parse_date_code(value);
    return parsed
      ? new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d))
      : null;
  }

  const raw = text(value);
  if (!raw) return null;

  const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    const [, year, month, day] = ymd;
    return validUtcDate(Number(year), Number(month), Number(day));
  }

  const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const [, day, month, year] = dmy;
    return validUtcDate(Number(year), Number(month), Number(day));
  }

  return null;
}

function validUtcDate(year: number, month: number, day: number): Date | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date
    : null;
}

function parseJenisKelamin(value: string | null): JenisKelamin | null {
  const upper = value?.toUpperCase();
  if (!upper) return null;
  if (upper === "LK" || upper.includes("LAKI")) return JenisKelamin.LK;
  if (upper === "PR" || upper.includes("PEREMPUAN")) return JenisKelamin.PR;
  return null;
}

function parseStatusKepegawaian(value: string | null): StatusKepegawaian | null {
  const upper = value?.toUpperCase() ?? "";
  if (!upper) return null;
  if (upper.includes("CPNS")) return StatusKepegawaian.CPNS;
  if (upper.includes("PPPK")) return StatusKepegawaian.PPPK;
  if (upper.includes("TB")) return StatusKepegawaian.PNS_TB;
  if (upper.includes("PNS")) return StatusKepegawaian.PNS;
  return null;
}


function deriveRole(jabatan: string): OrganizationRole {
  return jabatan.includes("Kepala")
    ? OrganizationRole.ATASAN
    : OrganizationRole.PEGAWAI;
}

function buildEmail(
  row: NormalizedRosterRow,
  emailOwners: Map<string, string>,
  usedEmails: Set<string>
): string {
  const base = `${(row.username ?? row.nip).toLowerCase()}@bps.go.id`;
  const candidates = [base, `${row.nip}@bps.go.id`, `menara.${row.nip}@bps.go.id`];
  for (const candidate of candidates) {
    const owner = emailOwners.get(candidate);
    if ((!owner || owner === row.nip) && !usedEmails.has(candidate)) {
      return candidate;
    }
  }
  throw new PegawaiSyncValidationError([
    `Baris ${row.rowNumber}: tidak dapat membuat email unik untuk NIP tersebut.`,
  ]);
}

export function normalizeRosterRow(
  row: Record<string, unknown>,
  rowNumber: number
): NormalizedRosterRow {
  const nip = requiredText(row, "nip", rowNumber);
  const nama = requiredText(row, "nama", rowNumber);
  const jabatan = requiredText(row, "jabatan", rowNumber);
  const golongan = requiredText(row, "golongan", rowNumber).replace(/\s+/g, "");

  if (!/^\d{18}$/.test(nip)) {
    throw new PegawaiSyncValidationError([
      `Baris ${rowNumber}: NIP harus 18 digit angka (${nip}).`,
    ]);
  }

  const rosterDate = (key: keyof typeof HEADER_ALIASES): Date | null => {
    const raw = rosterValue(row, key);
    if (!text(raw)) return null;
    const parsed = parseRosterDate(raw);
    if (!parsed) {
      throw new PegawaiSyncValidationError([
        `Baris ${rowNumber}: tanggal ${key} tidak valid (${raw}).`,
      ]);
    }
    return parsed;
  };

  return {
    rowNumber,
    nipBps: optionalText(row, "nipBps"),
    nip,
    nama,
    kodeOrg: optionalText(row, "kodeOrg"),
    jabatan,
    jabatanPenugasan: optionalText(row, "jabatanPenugasan"),
    wilayah: optionalText(row, "wilayah"),
    tmtJabatan: rosterDate("tmtJabatan"),
    golongan,
    tmtGolongan: rosterDate("tmtGolongan"),
    statusKepegawaian: parseStatusKepegawaian(optionalText(row, "status")),
    pendidikan: optionalText(row, "pendidikan"),
    tglIjazah: rosterDate("tglIjazah"),
    tmtCpns: rosterDate("tmtCpns"),
    tempatLahir: optionalText(row, "tempatLahir"),
    tanggalLahir: rosterDate("tanggalLahir"),
    jenisKelamin: parseJenisKelamin(optionalText(row, "jenisKelamin")),
    agama: optionalText(row, "agama"),
    username: optionalText(row, "username")?.toLowerCase() ?? null,
  };
}

function resolveUnitKerjaId(
  row: NormalizedRosterRow,
  references: PegawaiSyncReferences
): string {
  const kodeBps = row.wilayah ? WILAYAH_KE_KODE_BPS[row.wilayah] : undefined;
  const unitKerjaId = kodeBps ? references.unitByKodeBps.get(kodeBps) : undefined;
  if (!unitKerjaId) {
    throw new PegawaiSyncValidationError([
      `Baris ${row.rowNumber}: wilayah tidak dikenali (${row.wilayah ?? "-"}).`,
    ]);
  }
  return unitKerjaId;
}

export function buildPegawaiSyncPlan({
  mode,
  rows,
  references,
  existingPegawai,
}: {
  mode: PegawaiSyncMode;
  rows: NormalizedRosterRow[];
  references: PegawaiSyncReferences;
  existingPegawai: ExistingPegawaiSnapshot[];
}): PegawaiSyncPlan {
  if (rows.length === 0) {
    throw new PegawaiSyncValidationError(["File tidak berisi baris pegawai valid."]);
  }

  const issues: string[] = [];
  const activeExisting = existingPegawai.filter((pegawai) => !pegawai.deletedAt);
  const existingByNip = new Map(existingPegawai.map((pegawai) => [pegawai.nip, pegawai]));
  const emailOwners = new Map(activeExisting.map((pegawai) => [pegawai.email, pegawai.nip]));
  const importedNips = new Set<string>();
  const usedEmails = new Set<string>();
  const usedNipBps = new Set<string>();
  const usedUsernames = new Set<string>();
  const nipBpsOwners = new Map(
    activeExisting.flatMap((pegawai) =>
      pegawai.current?.nipBps ? [[pegawai.current.nipBps, pegawai.nip]] : []
    )
  );
  const usernameOwners = new Map(
    activeExisting.flatMap((pegawai) =>
      pegawai.current?.username ? [[pegawai.current.username, pegawai.nip]] : []
    )
  );
  const warnings: string[] = [];
  const unchangedNips: string[] = [];

  const records = rows.flatMap<PegawaiSyncPlanRecord>((row) => {
    if (importedNips.has(row.nip)) {
      issues.push(`Baris ${row.rowNumber}: NIP duplikat dalam file (${row.nip}).`);
      return [];
    }
    importedNips.add(row.nip);

    try {
      const unitKerjaId = resolveUnitKerjaId(row, references);
      const jenjang = deriveJenjang(row.jabatan);
      const existing = existingByNip.get(row.nip);
      if (existing?.deletedAt) {
        issues.push(
          `Baris ${row.rowNumber}: NIP ${row.nip} berbenturan dengan pegawai yang sudah dihapus.`
        );
        return [];
      }
      if (
        row.nipBps &&
        ((nipBpsOwners.get(row.nipBps) && nipBpsOwners.get(row.nipBps) !== row.nip) ||
          usedNipBps.has(row.nipBps))
      ) {
        issues.push(`Baris ${row.rowNumber}: NIP BPS duplikat (${row.nipBps}).`);
        return [];
      }
      if (
        row.username &&
        ((usernameOwners.get(row.username) &&
          usernameOwners.get(row.username) !== row.nip) ||
          usedUsernames.has(row.username))
      ) {
        issues.push(`Baris ${row.rowNumber}: username sudah dipakai oleh pegawai lain atau berulang dalam file.`);
        return [];
      }
      if (row.nipBps) usedNipBps.add(row.nipBps);
      if (row.username) usedUsernames.add(row.username);
      const canonical = kandidatNamaJabatan(row.jabatan);
      const jabatanId = (canonical ? references.jabatanByNama?.get(canonical) : null)
        ?? references.jabatanByAlias?.get(normalisasiAlias(row.jabatan)) ?? null;
      if (!jabatanId) {
        warnings.push(`Baris ${row.rowNumber}: jabatan belum tertaut katalog; selesaikan melalui katalog jabatan atau antrean.`);
      }
      const commonData: PegawaiUpdateData = {
        unitKerjaId,
        namaLengkap: row.nama,
        jabatan: row.jabatan,
        jenisJabatan: deriveJenisJabatan(row.jabatan),
        jabatanId,
        jenjangJabatanId: jenjang ? references.jenjangByNama.get(jenjang) ?? null : null,
        golongan: row.golongan,
        golonganId: references.golonganByKode.get(row.golongan) ?? null,
        role: deriveRole(row.jabatan),
      };

      const optionalValues: Array<
        [keyof PegawaiUpdateData, PegawaiUpdateData[keyof PegawaiUpdateData]]
      > = [
        ["nipBps", row.nipBps],
        ["username", row.username],
        ["jabatanPenugasan", row.jabatanPenugasan],
        ["statusKepegawaian", row.statusKepegawaian],
        ["tempatLahir", row.tempatLahir],
        ["tanggalLahir", row.tanggalLahir],
        ["jenisKelamin", row.jenisKelamin],
        ["agama", row.agama],
        ["pendidikanTerakhir", row.pendidikan],
        ["tglIjazah", row.tglIjazah],
        ["tmtCpns", row.tmtCpns],
        ["tmtGolongan", row.tmtGolongan],
        ["tmtJabatan", row.tmtJabatan],
      ];
      for (const [key, value] of optionalValues) {
        if (value !== null) Object.assign(commonData, { [key]: value });
      }

      if (existing) {
        const action =
          existing.status === StatusPegawai.NON_AKTIF ? "reactivate" : "update";
        const data: PegawaiUpdateData = {
          ...commonData,
          ...(action === "reactivate" ? { status: StatusPegawai.AKTIF } : {}),
        };
        if (
          action === "update" &&
          existing.current &&
          Object.entries(data).every(([key, value]) =>
            sameSyncValue(existing.current?.[key as keyof PegawaiUpdateData], value)
          )
        ) {
          unchangedNips.push(row.nip);
          return [];
        }
        return [{ nip: row.nip, action, data }];
      }

      const tanggalMasuk = row.tmtCpns;
      if (!tanggalMasuk) {
        issues.push(
          `Baris ${row.rowNumber}: TMT CPNS wajib diisi untuk pegawai baru.`
        );
        return [];
      }

      const email = buildEmail(row, emailOwners, usedEmails);
      usedEmails.add(email);
      if (email === `${row.nip}@bps.go.id` && row.username) {
        warnings.push(
          `Baris ${row.rowNumber}: email username sudah dipakai, memakai email berbasis NIP.`
        );
      }

      const data: PegawaiUpsertData = {
        unitKerjaId,
        atasanId: null,
        nipBps: row.nipBps,
        namaLengkap: row.nama,
        email,
        nomorHp: null,
        username: row.username,
        jabatan: row.jabatan,
        jabatanPenugasan: row.jabatanPenugasan,
        jabatanId,
        jenisJabatan: commonData.jenisJabatan!,
        jenjangJabatanId: commonData.jenjangJabatanId ?? null,
        golongan: row.golongan,
        golonganId: commonData.golonganId ?? null,
        eselon: null,
        role: commonData.role!,
        status: StatusPegawai.AKTIF,
        statusKepegawaian: row.statusKepegawaian,
        tempatLahir: row.tempatLahir,
        tanggalLahir: row.tanggalLahir,
        jenisKelamin: row.jenisKelamin,
        agama: row.agama,
        alamatAsal: null,
        pendidikanTerakhir: row.pendidikan,
        tglIjazah: row.tglIjazah,
        tmtCpns: row.tmtCpns,
        tmtGolongan: row.tmtGolongan,
        tmtJabatan: row.tmtJabatan,
        tanggalMasuk,
        foto: null,
      };

      return [
        {
          nip: row.nip,
          action: "create" as const,
          data,
        },
      ];
    } catch (error) {
      if (error instanceof PegawaiSyncValidationError) {
        issues.push(...error.issues);
        return [];
      }
      throw error;
    }
  });

  if (issues.length > 0) {
    throw new PegawaiSyncValidationError(issues);
  }

  const employeesToDeactivate = mode === "FULL_SNAPSHOT" ? activeExisting
    .filter(
      (pegawai) =>
        !importedNips.has(pegawai.nip) &&
        (pegawai.status === StatusPegawai.AKTIF ||
          pegawai.status === StatusPegawai.CUTI)
    )
    : [];
  const deactivateNips = employeesToDeactivate.map((pegawai) => pegawai.nip);
  const deactivateUserIds = employeesToDeactivate.flatMap((pegawai) =>
    pegawai.userAkun?.isActive ? [pegawai.userAkun.id] : []
  );
  const baselineVersions = activeExisting
    .filter((pegawai) => importedNips.has(pegawai.nip) || mode === "FULL_SNAPSHOT")
    .map((pegawai) => ({
      nip: pegawai.nip,
      updatedAt: pegawai.updatedAt?.toISOString() ?? "",
      accountUpdatedAt: pegawai.userAkun?.updatedAt?.toISOString() ?? null,
      accountIsActive: pegawai.userAkun?.isActive ?? null,
    }));

  return {
    mode,
    totalRows: rows.length,
    records,
    unchangedNips,
    baselineVersions,
    deactivateNips,
    deactivateUserIds,
    warnings,
  };
}

function sameSyncValue(left: unknown, right: unknown): boolean {
  if (left instanceof Date && right instanceof Date) {
    return left.getTime() === right.getTime();
  }
  return left === right;
}

export function computePegawaiSyncPlanDigest(input: {
  mode: PegawaiSyncMode;
  fileSha256: string;
  records: PegawaiSyncPlanRecord[];
  unchangedNips?: string[];
  baselineVersions?: PegawaiSyncPlan["baselineVersions"];
  deactivateNips: string[];
  deactivateUserIds: string[];
}): string {
  const canonical = JSON.stringify({
    mode: input.mode,
    fileSha256: input.fileSha256,
    records: [...input.records].sort((left, right) => left.nip.localeCompare(right.nip)),
    unchangedNips: [...(input.unchangedNips ?? [])].sort(),
    baselineVersions: [...(input.baselineVersions ?? [])].sort((left, right) =>
      left.nip.localeCompare(right.nip)
    ),
    deactivateNips: [...input.deactivateNips].sort(),
    deactivateUserIds: [...input.deactivateUserIds].sort(),
  });
  return createHash("sha256").update(canonical).digest("hex");
}

function findHeaderIndex(rows: unknown[][]): number {
  return rows.findIndex((row) => {
    const keys = row.map(normalizeKey);
    return HEADER_ALIASES.nip.some((key) => keys.includes(key)) &&
      HEADER_ALIASES.nama.some((key) => keys.includes(key));
  });
}

function sheetRowsToObjects(rows: unknown[][]): Array<{ rowNumber: number; values: Record<string, unknown> }> {
  const headerIndex = findHeaderIndex(rows);
  if (headerIndex < 0) {
    throw new PegawaiSyncValidationError([
      "Header Excel tidak ditemukan. Pastikan file memiliki kolom NIP dan Nama.",
    ]);
  }

  const headers = rows[headerIndex].map((header) => String(header ?? "").trim());
  return rows.slice(headerIndex + 1).flatMap((row, index) => {
    const hasAnyValue = row.some((cell) => text(cell));
    if (!hasAnyValue) return [];

    return [
      {
        rowNumber: headerIndex + index + 2,
        values: Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])),
      },
    ];
  });
}

export function parsePegawaiWorkbook(buffer: Buffer): NormalizedRosterRow[] {
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    raw: false,
  });
  const sheetName = workbook.SheetNames.includes("Pegawai")
    ? "Pegawai"
    : workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) {
    throw new PegawaiSyncValidationError(["Workbook tidak memiliki worksheet."]);
  }
  if (workbook.SheetNames.length > 10) {
    throw new PegawaiSyncValidationError([
      "Workbook memiliki terlalu banyak worksheet (maksimal 10).",
    ]);
  }
  const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1:A1");
  const rowCount = range.e.r - range.s.r + 1;
  const columnCount = range.e.c - range.s.c + 1;
  if (rowCount > 10_000 || columnCount > 100) {
    throw new PegawaiSyncValidationError([
      "Ukuran worksheet melebihi batas 10.000 baris atau 100 kolom.",
    ]);
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: true,
  });
  const objects = sheetRowsToObjects(rows);
  const normalizedRows: NormalizedRosterRow[] = [];
  const issues: string[] = [];

  objects.forEach(({ values: row, rowNumber }) => {
    const hasNip = optionalText(row, "nip");
    const hasNama = optionalText(row, "nama");
    if (!hasNip && !hasNama) return;

    try {
      normalizedRows.push(normalizeRosterRow(row, rowNumber));
    } catch (error) {
      if (error instanceof PegawaiSyncValidationError) {
        issues.push(...error.issues);
        return;
      }
      throw error;
    }
  });

  if (issues.length > 0) {
    throw new PegawaiSyncValidationError(issues);
  }

  return normalizedRows;
}

type PegawaiSyncSnapshotSelect = {
  id: true;
  kinaraUserId: true;
  nip: true;
  nipBps: true;
  namaLengkap: true;
  email: true;
  nomorHp: true;
  foto: true;
  username: true;
  unitKerjaId: true;
  atasanId: true;
  jabatan: true;
  jabatanPenugasan: true;
  jabatanId: true;
  jenisJabatan: true;
  jenjangJabatanId: true;
  golongan: true;
  golonganId: true;
  eselon: true;
  tanggalMasuk: true;
  role: true;
  status: true;
  statusKepegawaian: true;
  tempatLahir: true;
  tanggalLahir: true;
  jenisKelamin: true;
  agama: true;
  pendidikanTerakhir: true;
  tglIjazah: true;
  tmtCpns: true;
  tmtGolongan: true;
  tmtJabatan: true;
  deletedAt: true;
  updatedAt: true;
  userAkun?: {
    select: { id: true; isActive: true; deletedAt: true; updatedAt: true };
  };
};

type PegawaiSyncSnapshotDbRow = {
  id: string;
  kinaraUserId: string | null;
  nip: string;
  email: string;
  nomorHp: string | null;
  foto: string | null;
  atasanId: string | null;
  eselon: string | null;
  tanggalMasuk: Date;
  status: StatusPegawai;
  deletedAt: Date | null;
  updatedAt: Date;
  userAkun?: {
    id: string;
    isActive: boolean;
    deletedAt: Date | null;
    updatedAt: Date;
  } | null;
} & Required<PegawaiUpdateData>;

/** Mirror struktural Prisma InputJsonValue — saling assignable tanpa impor Prisma. */
type AuditJsonInput =
  | string
  | number
  | boolean
  | AuditJsonInput[]
  | { [key: string]: AuditJsonInput }
  | { toJSON(): unknown };

/**
 * Port struktural penyimpanan untuk sinkronisasi pegawai: subset minimal
 * kemampuan baca/tulis yang dibutuhkan. `PrismaClient` dan hasil
 * `$transaction`-nya memenuhinya secara struktural, sehingga core tidak
 * perlu mengimpor tipe Prisma.
 *
 * ponytail: core masih mengetahui bentuk query (select/where literal);
 * ekstraksi penuh ke repository deferred sampai agregat pegawai bertambah.
 */
export interface PegawaiSyncDb extends PegawaiOutboxTx {
  golongan: {
    findMany(args: {
      // Bagian 1 menjaga perilaku lama: sync belum menautkan PPPK ke
      // golongan. Pembukaannya terjadi di Bagian 3, saat referensi golongan
      // pegawai menjadi wajib untuk PPPK juga.
      where: { jenis: typeof JenisGolongan.PNS };
      select: { id: true; kode: true };
    }): Promise<Array<{ id: string; kode: string }>>;
  };
  jenjangJabatan: {
    findMany(args: {
      select: { id: true; nama: true };
    }): Promise<Array<{ id: string; nama: string }>>;
  };
  jabatan: {
    findMany(args: { where: { aktif: true }; select: { id: true; nama: true } }): Promise<Array<{ id: string; nama: string }>>;
  };
  jabatanAlias: {
    findMany(args: { where: { jabatan: { aktif: true } }; select: { alias: true; jabatanId: true } }): Promise<Array<{ alias: string; jabatanId: string }>>;
  };
  pegawai: {
    findMany(args: {
      where?: {
        nip?: { in: string[] };
        deletedAt?: null;
      };
      select?: PegawaiSyncSnapshotSelect;
    }): Promise<PegawaiSyncSnapshotDbRow[]>;
    create(args: {
      data: { id: string; nip: string; kinaraUserId: null } & PegawaiUpsertData;
    }): Promise<PegawaiSyncInputRow>;
    update(args: {
      where: { nip: string; deletedAt: null };
      data: PegawaiUpdateData;
    }): Promise<PegawaiSyncInputRow>;
    updateMany(args: {
      where: { nip: { in: string[] }; deletedAt: null };
      data: { status: StatusPegawai; deletedAt: Date };
    }): Promise<unknown>;
  };
  user: {
    update(args: {
      where: { id: string };
      data: { isActive: boolean };
    }): Promise<unknown>;
  };
  auditLog: {
    create(args: {
      data: {
        entity: string;
        entityId: string;
        action: AuditAction;
        actorId: string;
        before?: AuditJsonInput;
        after?: AuditJsonInput;
        catatan?: string | null;
      };
    }): Promise<unknown>;
  };
}

export interface PegawaiSyncStore {
  /** Koneksi baca (non-transaksional) untuk preview. */
  reader(): PegawaiSyncDb;
  /** Satu transaksi serializable: baca rencana ulang + tulis + outbox + audit. */
  runInSerializableTransaction<T>(
    fn: (db: PegawaiSyncDb & PenyediaanAkunTx) => Promise<T>
  ): Promise<T>;
}

async function loadPegawaiSyncPlan(
  db: PegawaiSyncDb,
  buffer: Buffer,
  mode: PegawaiSyncMode
): Promise<PegawaiSyncPlan> {
  const rows = parsePegawaiWorkbook(buffer);

  const unitKerja = await db.unitKerja.findMany({
    where: { deletedAt: null, kodeBps: { not: null } },
    select: { id: true, code: true, kodeBps: true, name: true },
  });
  const golongan = await db.golongan.findMany({
    where: { jenis: JenisGolongan.PNS },
    select: { id: true, kode: true },
  });
  const jenjangJabatan = await db.jenjangJabatan.findMany({
    select: { id: true, nama: true },
  });
  const jabatan = await db.jabatan.findMany({ where: { aktif: true }, select: { id: true, nama: true } });
  const aliases = await db.jabatanAlias.findMany({ where: { jabatan: { aktif: true } }, select: { alias: true, jabatanId: true } });
  const existingPegawai = await db.pegawai.findMany({
    select: {
      id: true,
      kinaraUserId: true,
      nip: true,
      nipBps: true,
      namaLengkap: true,
      email: true,
      nomorHp: true,
      foto: true,
      username: true,
      unitKerjaId: true,
      atasanId: true,
      jabatan: true,
      jabatanPenugasan: true,
      jabatanId: true,
      jenisJabatan: true,
      jenjangJabatanId: true,
      golongan: true,
      golonganId: true,
      eselon: true,
      tanggalMasuk: true,
      role: true,
      status: true,
      statusKepegawaian: true,
      tempatLahir: true,
      tanggalLahir: true,
      jenisKelamin: true,
      agama: true,
      pendidikanTerakhir: true,
      tglIjazah: true,
      tmtCpns: true,
      tmtGolongan: true,
      tmtJabatan: true,
      deletedAt: true,
      updatedAt: true,
      userAkun: {
        select: { id: true, isActive: true, deletedAt: true, updatedAt: true },
      },
    },
  });

  return buildPegawaiSyncPlan({
    mode,
    rows,
    references: {
      unitByKodeBps: new Map(
        unitKerja.flatMap((unit) => (unit.kodeBps ? [[unit.kodeBps, unit.id]] : []))
      ),
      golonganByKode: new Map(golongan.map((item) => [item.kode, item.id])),
      jenjangByNama: new Map(jenjangJabatan.map((item) => [item.nama, item.id])),
      jabatanByNama: new Map(jabatan.map((item) => [item.nama, item.id])),
      jabatanByAlias: new Map(aliases.map((item) => [item.alias, item.jabatanId])),
    },
    existingPegawai: existingPegawai.map((pegawai) => ({
      id: pegawai.id,
      nip: pegawai.nip,
      email: pegawai.email,
      status: pegawai.status,
      deletedAt: pegawai.deletedAt,
      updatedAt: pegawai.updatedAt,
      userAkun:
        pegawai.userAkun && !pegawai.userAkun.deletedAt
          ? {
              id: pegawai.userAkun.id,
              isActive: pegawai.userAkun.isActive,
              updatedAt: pegawai.userAkun.updatedAt,
            }
          : null,
      current: {
        unitKerjaId: pegawai.unitKerjaId,
        nipBps: pegawai.nipBps,
        namaLengkap: pegawai.namaLengkap,
        username: pegawai.username,
        jabatan: pegawai.jabatan,
        jabatanPenugasan: pegawai.jabatanPenugasan,
        jabatanId: pegawai.jabatanId,
        jenisJabatan: pegawai.jenisJabatan,
        jenjangJabatanId: pegawai.jenjangJabatanId,
        golongan: pegawai.golongan,
        golonganId: pegawai.golonganId,
        role: pegawai.role,
        statusKepegawaian: pegawai.statusKepegawaian,
        tempatLahir: pegawai.tempatLahir,
        tanggalLahir: pegawai.tanggalLahir,
        jenisKelamin: pegawai.jenisKelamin,
        agama: pegawai.agama,
        pendidikanTerakhir: pegawai.pendidikanTerakhir,
        tglIjazah: pegawai.tglIjazah,
        tmtCpns: pegawai.tmtCpns,
        tmtGolongan: pegawai.tmtGolongan,
        tmtJabatan: pegawai.tmtJabatan,
      },
    })),
  });
}

function summarizePlan(plan: PegawaiSyncPlan): PegawaiSyncSummary {
  return {
    processedRows: plan.totalRows,
    created: plan.records.filter((record) => record.action === "create").length,
    updated: plan.records.filter((record) => record.action === "update").length,
    unchanged: plan.unchangedNips.length,
    reactivated: plan.records.filter((record) => record.action === "reactivate").length,
    employeeDeactivations: plan.deactivateNips.length,
    accountDeactivations: plan.deactivateUserIds.length,
  };
}

export async function previewPegawaiSync(
  store: PegawaiSyncStore,
  input: {
    buffer: Buffer;
    fileName: string;
    fileSha256: string;
    mode: PegawaiSyncMode;
  }
): Promise<{ preview: PegawaiSyncPreview; plan: PegawaiSyncPlan }> {
  const plan = await loadPegawaiSyncPlan(store.reader(), input.buffer, input.mode);
  const planDigest = computePegawaiSyncPlanDigest({
    ...plan,
    fileSha256: input.fileSha256,
  });
  return {
    plan,
    preview: {
      kind: "PEGAWAI",
      fileName: input.fileName,
      fileSha256: input.fileSha256,
      planDigest,
      mode: input.mode,
      summary: summarizePlan(plan),
      warnings: plan.warnings,
      blockers: [],
      conflicts: [],
      rejected: [],
      canApply: true,
    },
  };
}

const labelPegawai = ({ namaLengkap, nip }: PegawaiAkunRef) => `${namaLengkap} (NIP ${nip})`;

export async function applyPegawaiSync(
  store: PegawaiSyncStore,
  input: {
    buffer: Buffer;
    fileSha256: string;
    mode: PegawaiSyncMode;
    expectedPlanDigest: string;
    confirmFullSnapshot: boolean;
    actorId: string;
    passwordHasher: PasswordHasher;
  }
): Promise<PegawaiSyncResult> {
  const passwordHash = await hashKataSandiAcak(input.passwordHasher);
  return store.runInSerializableTransaction(
    async (tx) => {
      const plan = await loadPegawaiSyncPlan(tx, input.buffer, input.mode);
      const planDigest = computePegawaiSyncPlanDigest({
        ...plan,
        fileSha256: input.fileSha256,
      });
      if (planDigest !== input.expectedPlanDigest) {
        throw new ConflictError(
          "Data berubah setelah preview. Buat preview baru sebelum menerapkan sinkronisasi."
        );
      }
      if (
        input.mode === "FULL_SNAPSHOT" &&
        plan.deactivateNips.length > 0 &&
        !input.confirmFullSnapshot
      ) {
        throw new ValidationError(
          "Konfirmasi mode snapshot penuh wajib diberikan.",
          []
        );
      }

      const changedRows = [];
      for (const record of plan.records) {
        if (record.action === "create") {
          changedRows.push(
            await tx.pegawai.create({
              data: {
                id: randomUUID(),
                nip: record.nip,
                kinaraUserId: null,
                ...record.data,
              },
            })
          );
        } else {
          changedRows.push(
            await tx.pegawai.update({
              where: { nip: record.nip, deletedAt: null },
              data: record.data,
            })
          );
        }
      }
      await recordPegawaiChanges(tx, changedRows, ChangeAction.UPSERT, "excel-sync");

      if (plan.deactivateNips.length > 0) {
        await tx.pegawai.updateMany({
          where: { nip: { in: plan.deactivateNips }, deletedAt: null },
          data: { status: StatusPegawai.NON_AKTIF, deletedAt: new Date() },
        });
        const deactivatedRows = await tx.pegawai.findMany({
          where: { nip: { in: plan.deactivateNips } },
        });
        await recordPegawaiChanges(
          tx,
          deactivatedRows,
          ChangeAction.DELETE,
          "excel-sync"
        );
      }

      for (const userId of plan.deactivateUserIds) {
        await tx.user.update({ where: { id: userId }, data: { isActive: false } });
        await tx.auditLog.create({
          data: {
            entity: "user_account",
            entityId: userId,
            action: AuditAction.STATUS,
            actorId: input.actorId,
            before: { isActive: true },
            after: { isActive: false, source: "pegawai-full-sync" },
            catatan: "Akun dinonaktifkan oleh sinkronisasi pegawai penuh",
          },
        });
      }

      // Termasuk baris tanpa perubahan: pegawai lama bisa saja belum punya akun.
      const akun = await sediakanAkunPegawai(tx, {
        nips: [...plan.records.map((record) => record.nip), ...plan.unchangedNips],
        passwordHash,
        actorId: input.actorId,
        source: "excel-sync",
      });

      const summary = summarizePlan(plan);
      await tx.auditLog.create({
        data: {
          entity: "pegawai_sync",
          entityId: planDigest,
          action: AuditAction.UPDATE,
          actorId: input.actorId,
          after: {
            fileSha256: input.fileSha256,
            mode: input.mode,
            summary,
          },
          catatan: "Sinkronisasi roster pegawai diterapkan",
        },
      });

      return {
        processedRows: summary.processedRows,
        created: summary.created,
        updated: summary.updated,
        unchanged: summary.unchanged,
        reactivated: summary.reactivated,
        deactivated: summary.employeeDeactivations,
        accountDeactivations: summary.accountDeactivations,
        accountsCreated: akun.dibuat.length,
        accountEmailConflicts: akun.bentrokEmail.map(labelPegawai),
        accountsNeedingReview: akun.perluDitinjau.map(labelPegawai),
        warnings: plan.warnings,
      };
    }
  );
}
