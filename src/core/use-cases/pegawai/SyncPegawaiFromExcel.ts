import { randomUUID } from "node:crypto";
import * as XLSX from "@e965/xlsx";
import {
  ChangeAction,
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
  type PrismaClient,
} from "@/generated/prisma/client";
import { recordPegawaiChanges } from "@/core/services/pegawai-change-log";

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

const JENJANG_KEYWORDS = [
  "Ahli Pertama",
  "Ahli Muda",
  "Ahli Madya",
  "Ahli Utama",
  "Penyelia",
  "Mahir",
  "Terampil",
  "Pemula",
];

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
  nip: string;
  email: string;
  status: StatusPegawai;
};

export type PegawaiSyncReferences = {
  unitByKodeBps: Map<string, string>;
  golonganByKode: Map<string, string>;
  jenjangByNama: Map<string, string>;
};

export type PegawaiSyncPlanRecord = {
  nip: string;
  action: "create" | "update" | "reactivate";
  data: PegawaiUpsertData;
};

export type PegawaiSyncPlan = {
  records: PegawaiSyncPlanRecord[];
  deactivateNips: string[];
  warnings: string[];
};

export type PegawaiSyncResult = {
  processedRows: number;
  created: number;
  updated: number;
  reactivated: number;
  deactivated: number;
  warnings: string[];
};

export class PegawaiSyncValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join("\n"));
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
  const aliases = HEADER_ALIASES[key];
  const found = Object.entries(row).find(([header]) =>
    aliases.includes(normalizeKey(header) as never)
  );
  return found ? text(found[1]) : null;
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
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  }

  const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const [, day, month, year] = dmy;
    return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime())
    ? null
    : new Date(Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()));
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

function deriveJenjang(jabatan: string): string | null {
  return JENJANG_KEYWORDS.find((keyword) => jabatan.includes(keyword)) ?? null;
}

function deriveJenisJabatan(jabatan: string, jenjang: string | null): JenisJabatan {
  if (jabatan.includes("Fungsional Umum")) return JenisJabatan.PELAKSANA;
  if (jenjang) return JenisJabatan.FUNGSIONAL;
  if (jabatan.includes("Kepala BPS")) return JenisJabatan.JPT;
  if (jabatan.includes("Kepala")) return JenisJabatan.ADMINISTRATOR;
  return JenisJabatan.PELAKSANA;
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
  const baseOwner = emailOwners.get(base);
  if ((!baseOwner || baseOwner === row.nip) && !usedEmails.has(base)) {
    return base;
  }

  return `${row.nip}@bps.go.id`;
}

export function normalizeRosterRow(
  row: Record<string, unknown>,
  rowNumber: number
): NormalizedRosterRow {
  const nip = requiredText(row, "nip", rowNumber);
  const nama = requiredText(row, "nama", rowNumber);
  const jabatan = optionalText(row, "jabatan") ?? "-";
  const golongan = optionalText(row, "golongan")?.replace(/\s+/g, "") ?? "-";

  if (!/^\d{8,30}$/.test(nip)) {
    throw new PegawaiSyncValidationError([
      `Baris ${rowNumber}: NIP tidak valid (${nip}).`,
    ]);
  }

  return {
    rowNumber,
    nipBps: optionalText(row, "nipBps"),
    nip,
    nama,
    kodeOrg: optionalText(row, "kodeOrg"),
    jabatan,
    jabatanPenugasan: optionalText(row, "jabatanPenugasan"),
    wilayah: optionalText(row, "wilayah"),
    tmtJabatan: parseRosterDate(optionalText(row, "tmtJabatan")),
    golongan,
    tmtGolongan: parseRosterDate(optionalText(row, "tmtGolongan")),
    statusKepegawaian: parseStatusKepegawaian(optionalText(row, "status")),
    pendidikan: optionalText(row, "pendidikan"),
    tglIjazah: parseRosterDate(optionalText(row, "tglIjazah")),
    tmtCpns: parseRosterDate(optionalText(row, "tmtCpns")),
    tempatLahir: optionalText(row, "tempatLahir"),
    tanggalLahir: parseRosterDate(optionalText(row, "tanggalLahir")),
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
  rows,
  references,
  existingPegawai,
}: {
  rows: NormalizedRosterRow[];
  references: PegawaiSyncReferences;
  existingPegawai: ExistingPegawaiSnapshot[];
}): PegawaiSyncPlan {
  if (rows.length === 0) {
    throw new PegawaiSyncValidationError(["File tidak berisi baris pegawai valid."]);
  }

  const issues: string[] = [];
  const existingByNip = new Map(existingPegawai.map((pegawai) => [pegawai.nip, pegawai]));
  const emailOwners = new Map(existingPegawai.map((pegawai) => [pegawai.email, pegawai.nip]));
  const importedNips = new Set<string>();
  const usedEmails = new Set<string>();
  const warnings: string[] = [];

  const records = rows.flatMap<PegawaiSyncPlanRecord>((row) => {
    if (importedNips.has(row.nip)) {
      issues.push(`Baris ${row.rowNumber}: NIP duplikat dalam file (${row.nip}).`);
      return [];
    }
    importedNips.add(row.nip);

    try {
      const unitKerjaId = resolveUnitKerjaId(row, references);
      const jenjang = deriveJenjang(row.jabatan);
      const email = buildEmail(row, emailOwners, usedEmails);
      usedEmails.add(email);

      if (email === `${row.nip}@bps.go.id` && row.username) {
        warnings.push(
          `Baris ${row.rowNumber}: email username ${row.username}@bps.go.id sudah dipakai, memakai email berbasis NIP.`
        );
      }

      const existing = existingByNip.get(row.nip);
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
        jenisJabatan: deriveJenisJabatan(row.jabatan, jenjang),
        jenjangJabatanId: jenjang ? references.jenjangByNama.get(jenjang) ?? null : null,
        golongan: row.golongan,
        golonganId: references.golonganByKode.get(row.golongan) ?? null,
        eselon: null,
        role: deriveRole(row.jabatan),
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
        tanggalMasuk: row.tmtCpns ?? row.tmtGolongan ?? new Date(Date.UTC(2000, 0, 1)),
        foto: null,
      };

      return [
        {
          nip: row.nip,
          action: !existing
            ? "create"
            : existing.status === StatusPegawai.NON_AKTIF
              ? "reactivate"
              : "update",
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

  const deactivateNips = existingPegawai
    .filter(
      (pegawai) =>
        !importedNips.has(pegawai.nip) &&
        (pegawai.status === StatusPegawai.AKTIF ||
          pegawai.status === StatusPegawai.CUTI)
    )
    .map((pegawai) => pegawai.nip);

  return { records, deactivateNips, warnings };
}

function findHeaderIndex(rows: unknown[][]): number {
  return rows.findIndex((row) => {
    const keys = row.map(normalizeKey);
    return keys.includes("nip") && keys.includes("nama");
  });
}

function sheetRowsToObjects(rows: unknown[][]): Record<string, unknown>[] {
  const headerIndex = findHeaderIndex(rows);
  if (headerIndex < 0) {
    throw new PegawaiSyncValidationError([
      "Header Excel tidak ditemukan. Pastikan file memiliki kolom NIP dan Nama.",
    ]);
  }

  const headers = rows[headerIndex].map((header) => String(header ?? "").trim());
  return rows.slice(headerIndex + 1).flatMap((row) => {
    const hasAnyValue = row.some((cell) => text(cell));
    if (!hasAnyValue) return [];

    return [
      Object.fromEntries(
        headers.map((header, index) => [header, row[index] ?? ""])
      ),
    ];
  });
}

export function parsePegawaiWorkbook(buffer: Buffer): NormalizedRosterRow[] {
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    raw: false,
  });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) {
    throw new PegawaiSyncValidationError(["Workbook tidak memiliki worksheet."]);
  }

  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  const objects = sheetRowsToObjects(rows);
  const normalizedRows: NormalizedRosterRow[] = [];
  const issues: string[] = [];

  objects.forEach((row, index) => {
    const rowNumber = index + 2;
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

export async function syncPegawaiFromWorkbook(
  prisma: PrismaClient,
  buffer: Buffer
): Promise<PegawaiSyncResult> {
  const rows = parsePegawaiWorkbook(buffer);

  const [unitKerja, golongan, jenjangJabatan, existingPegawai] = await Promise.all([
    prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, kodeBps: true },
    }),
    prisma.golongan.findMany({ select: { id: true, kode: true } }),
    prisma.jenjangJabatan.findMany({ select: { id: true, nama: true } }),
    prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { nip: true, email: true, status: true },
    }),
  ]);

  const plan = buildPegawaiSyncPlan({
    rows,
    references: {
      unitByKodeBps: new Map(
        unitKerja.flatMap((unit) => (unit.kodeBps ? [[unit.kodeBps, unit.id]] : []))
      ),
      golonganByKode: new Map(golongan.map((item) => [item.kode, item.id])),
      jenjangByNama: new Map(jenjangJabatan.map((item) => [item.nama, item.id])),
    },
    existingPegawai,
  });

  await prisma.$transaction(async (tx) => {
    const upsertedRows = [];
    for (const record of plan.records) {
      upsertedRows.push(
        await tx.pegawai.upsert({
          where: { nip: record.nip },
          update: record.data,
          create: {
            id: randomUUID(),
            nip: record.nip,
            kinaraUserId: null,
            ...record.data,
          },
        })
      );
    }
    await recordPegawaiChanges(tx, upsertedRows, ChangeAction.UPSERT, "excel-sync");

    if (plan.deactivateNips.length > 0) {
      await tx.pegawai.updateMany({
        where: { nip: { in: plan.deactivateNips }, deletedAt: null },
        data: { status: StatusPegawai.NON_AKTIF },
      });
      const deactivatedRows = await tx.pegawai.findMany({
        where: { nip: { in: plan.deactivateNips }, deletedAt: null },
      });
      await recordPegawaiChanges(
        tx,
        deactivatedRows,
        ChangeAction.UPSERT,
        "excel-sync"
      );
    }
  });

  return {
    processedRows: plan.records.length,
    created: plan.records.filter((record) => record.action === "create").length,
    updated: plan.records.filter((record) => record.action === "update").length,
    reactivated: plan.records.filter((record) => record.action === "reactivate").length,
    deactivated: plan.deactivateNips.length,
    warnings: plan.warnings,
  };
}
