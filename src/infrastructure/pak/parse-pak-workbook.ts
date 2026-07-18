import * as nodeFs from "node:fs";
import { basename } from "node:path";
import * as XLSX from "@e965/xlsx";
import type {
  PakAkFungsionalReference,
  PakBulanReference,
  PakJafungReference,
  PakNilaiSkpReference,
  PakProjection2026Row,
  PakWorkbookIssue,
  ParsedPakEmployeeRecord,
  ParsedPakWorkbook,
} from "@/core/use-cases/pak-import/import-types";

// The ESM build requires the host filesystem adapter to support read/writeFile.
XLSX.set_fs(nodeFs);

type CellValue = string | number | boolean | Date | null | undefined;
type WorkbookRow = CellValue[];

const SHEETS = {
  bulan: "Bulan",
  jafung: "Jafung",
  nilaiSkp: "Nilai SKP",
  akFungsional: "AK_Fungsional",
  pegawai: "Daftar Pegawai (New)",
  projection: "PAK 2026",
} as const;

function text(value: CellValue): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function finiteNumber(value: CellValue): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function integer(value: CellValue): number | null {
  const number = finiteNumber(value);
  return number !== null && Number.isInteger(number) ? number : null;
}

function hasContent(row: WorkbookRow): boolean {
  return row.some((value) => text(value) !== "");
}

function normalizedHeader(value: CellValue): string {
  return text(value).toLocaleLowerCase("id-ID").replace(/[_\s.]+/g, " ");
}

/** Normalization is used only to join workbook rows; database identity remains NIP. */
export function normalizePakEmployeeName(value: CellValue): string {
  return text(value)
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("id-ID")
    .replace(/[^\p{Letter}\p{Number}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function requireRows(workbook: XLSX.WorkBook, sheetName: string): WorkbookRow[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Workbook tidak memiliki sheet wajib "${sheetName}".`);
  }
  return XLSX.utils.sheet_to_json<WorkbookRow>(sheet, {
    header: 1,
    defval: null,
    raw: true,
    blankrows: true,
  });
}

function findHeaderRow(
  rows: WorkbookRow[],
  sheetName: string,
  requiredLabels: string[]
): number {
  const wanted = requiredLabels.map(normalizedHeader);
  const index = rows.findIndex((row) => {
    const labels = new Set(row.map(normalizedHeader));
    return wanted.every((label) => labels.has(label));
  });
  if (index < 0) {
    throw new Error(
      `Sheet ${sheetName} tidak memiliki header wajib: ${requiredLabels.join(", ")}.`
    );
  }
  return index;
}

function requireText(
  value: CellValue,
  sheetName: string,
  sourceRow: number,
  field: string
): string {
  const parsed = text(value);
  if (!parsed) {
    throw new Error(`${sheetName} baris ${sourceRow}: ${field} wajib diisi.`);
  }
  return parsed;
}

function requireNumber(
  value: CellValue,
  sheetName: string,
  sourceRow: number,
  field: string
): number {
  const parsed = finiteNumber(value);
  if (parsed === null) {
    throw new Error(`${sheetName} baris ${sourceRow}: ${field} wajib berupa angka.`);
  }
  return parsed;
}

function requireNonNegativeNumber(
  value: CellValue,
  sheetName: string,
  sourceRow: number,
  field: string
): number {
  const parsed = requireNumber(value, sheetName, sourceRow, field);
  if (parsed < 0) {
    throw new Error(`${sheetName} baris ${sourceRow}: ${field} tidak boleh negatif.`);
  }
  return parsed;
}

function assertUniqueReferenceKeys(
  sheetName: string,
  keys: string[]
): void {
  const normalized = keys.map((key) => normalizedHeader(key));
  if (new Set(normalized).size !== normalized.length) {
    throw new Error(`${sheetName} memuat kunci referensi duplikat.`);
  }
}

function parseBulan(rows: WorkbookRow[]): PakBulanReference[] {
  const header = findHeaderRow(rows, SHEETS.bulan, [
    "Indeks Bulan",
    "Nama Bulan",
  ]);
  const parsed = rows
    .slice(header + 1)
    .map((row, offset) => ({ row, sourceRow: header + offset + 2 }))
    .filter(({ row }) => hasContent(row))
    .map(({ row, sourceRow }) => {
      const indeks = integer(row[0]);
      if (indeks === null || indeks < 1 || indeks > 12) {
        throw new Error(
          `${SHEETS.bulan} baris ${sourceRow}: indeks bulan harus 1-12.`
        );
      }
      return {
        sourceRow,
        indeks,
        nama: requireText(row[1], SHEETS.bulan, sourceRow, "Nama Bulan"),
      } satisfies PakBulanReference;
    });

  const indices = new Set(parsed.map((row) => row.indeks));
  if (parsed.length !== 12 || indices.size !== 12) {
    throw new Error(`${SHEETS.bulan} harus memuat tepat 12 indeks bulan unik.`);
  }
  return parsed;
}

function parseJafung(rows: WorkbookRow[]): PakJafungReference[] {
  const header = findHeaderRow(rows, SHEETS.jafung, ["No", "Jabatan"]);
  const parsed = rows
    .slice(header + 1)
    .map((row, offset) => ({ row, sourceRow: header + offset + 2 }))
    .filter(({ row }) => integer(row[0]) !== null)
    .map(({ row, sourceRow }) => ({
      sourceRow,
      nama: requireText(row[1], SHEETS.jafung, sourceRow, "Jabatan"),
      koefisienTahunan: requireNonNegativeNumber(
        row[2],
        SHEETS.jafung,
        sourceRow,
        "Koef_tahunan"
      ),
    }));
  if (parsed.length === 0) throw new Error(`${SHEETS.jafung} tidak memiliki data.`);
  assertUniqueReferenceKeys(SHEETS.jafung, parsed.map((row) => row.nama));
  return parsed;
}

function parseNilaiSkp(rows: WorkbookRow[]): PakNilaiSkpReference[] {
  const header = findHeaderRow(rows, SHEETS.nilaiSkp, ["No", "Nilai SKP"]);
  const parsed = rows
    .slice(header + 1)
    .map((row, offset) => ({ row, sourceRow: header + offset + 2 }))
    .filter(({ row }) => integer(row[0]) !== null)
    .map(({ row, sourceRow }) => ({
      sourceRow,
      nama: requireText(row[1], SHEETS.nilaiSkp, sourceRow, "Nilai SKP"),
      nilaiSkp: requireNonNegativeNumber(row[2], SHEETS.nilaiSkp, sourceRow, "Koef SKP"),
      pengali: requireNonNegativeNumber(row[3], SHEETS.nilaiSkp, sourceRow, "Pengali"),
    }));
  if (parsed.length === 0) {
    throw new Error(`${SHEETS.nilaiSkp} tidak memiliki data.`);
  }
  assertUniqueReferenceKeys(SHEETS.nilaiSkp, parsed.map((row) => row.nama));
  return parsed;
}

function parseAkFungsional(rows: WorkbookRow[]): PakAkFungsionalReference[] {
  const header = findHeaderRow(rows, SHEETS.akFungsional, [
    "No",
    "Kategori",
    "Jenjang",
    "Golongan",
    "Gabung",
  ]);
  const parsed = rows
    .slice(header + 1)
    .map((row, offset) => ({ row, sourceRow: header + offset + 2 }))
    .filter(({ row }) => integer(row[0]) !== null)
    .map(({ row, sourceRow }) => ({
      sourceRow,
      kategori: requireText(row[1], SHEETS.akFungsional, sourceRow, "Kategori"),
      jenjang: requireText(row[2], SHEETS.akFungsional, sourceRow, "Jenjang"),
      golongan: requireText(row[3], SHEETS.akFungsional, sourceRow, "Golongan"),
      gabungan: requireText(row[4], SHEETS.akFungsional, sourceRow, "Gabung"),
      batasBawah: requireNonNegativeNumber(
        row[5],
        SHEETS.akFungsional,
        sourceRow,
        "Batas Bawah"
      ),
      batasAtas: requireNonNegativeNumber(
        row[6],
        SHEETS.akFungsional,
        sourceRow,
        "Batas Atas"
      ),
      nilaiDasar: requireNonNegativeNumber(
        row[7],
        SHEETS.akFungsional,
        sourceRow,
        "Nilai Dasar"
      ),
      nilaiBatasBaru: requireNonNegativeNumber(
        row[8],
        SHEETS.akFungsional,
        sourceRow,
        "Nilai Batas Baru"
      ),
    }));
  if (parsed.length === 0) {
    throw new Error(`${SHEETS.akFungsional} tidak memiliki data.`);
  }
  for (const row of parsed) {
    if (row.batasAtas < row.batasBawah) {
      throw new Error(
        `${SHEETS.akFungsional} baris ${row.sourceRow}: Batas Atas lebih kecil dari Batas Bawah.`
      );
    }
  }
  assertUniqueReferenceKeys(
    SHEETS.akFungsional,
    parsed.map((row) => row.gabungan)
  );
  return parsed;
}

interface ProjectionParseResult {
  rows: PakProjection2026Row[];
  sourceRows: Array<{ sourceRow: number; nama: string }>;
  issues: PakWorkbookIssue[];
}

function parseProjectionRows(rows: WorkbookRow[]): ProjectionParseResult {
  const header = findHeaderRow(rows, SHEETS.projection, [
    "Nama",
    "Jabatan",
    "Jenjang",
    "Gabung",
  ]);
  const candidates = rows
    .slice(header + 1)
    .map((row, offset) => ({ row, sourceRow: header + offset + 2 }))
    .filter(({ row }) => text(row[0]) !== "");

  return candidates.reduce<ProjectionParseResult>(
    (result, { row, sourceRow }) => {
      const nama = text(row[0]);
      const sourceRows = [...result.sourceRows, { sourceRow, nama }];
      const koefisienTahunan = finiteNumber(row[4]);
      const nilaiBatasBaru = finiteNumber(row[9]);
      const pengali = finiteNumber(row[12]);
      const akBulanan = finiteNumber(row[13]);
      const requiredText = [row[1], row[2], row[7], row[8], row[11]].map(text);

      if (
        requiredText.some((value) => !value) ||
        koefisienTahunan === null ||
        nilaiBatasBaru === null ||
        pengali === null ||
        akBulanan === null
      ) {
        return {
          rows: result.rows,
          sourceRows,
          issues: [
            ...result.issues,
            {
              code: "INVALID_PROJECTION",
              sheet: SHEETS.projection,
              sourceRow,
              nama,
              message: `PAK 2026 baris ${sourceRow} memiliki input proyeksi tidak lengkap.`,
            },
          ],
        };
      }

      return {
        rows: [
          ...result.rows,
          {
            sourceRow,
            nama,
            jabatan: requiredText[0],
            jenjang: requiredText[1],
            golonganKode: requiredText[2],
            gabungan: requiredText[3],
            koefisienTahunan,
            nilaiBatasBaru,
            predikat: requiredText[4],
            pengali,
            akBulanan,
          },
        ],
        sourceRows,
        issues: result.issues,
      };
    },
    { rows: [], sourceRows: [], issues: [] }
  );
}

interface EmployeeParseResult {
  records: Omit<ParsedPakEmployeeRecord, "proyeksi2026">[];
  issues: PakWorkbookIssue[];
}

function parseEmployeeRows(rows: WorkbookRow[]): EmployeeParseResult {
  const header = findHeaderRow(rows, SHEETS.pegawai, ["NIP", "Nama"]);
  const candidates = rows
    .slice(header + 1)
    .map((row, offset) => ({ row, sourceRow: header + offset + 2 }))
    .filter(({ row }) => text(row[2]) !== "" || text(row[6]) !== "");

  const parsed = candidates.reduce<EmployeeParseResult>(
    (result, { row, sourceRow }) => {
      const nip = text(row[2]).replace(/\s+/g, "");
      const nama = text(row[6]);
      const latestAk = finiteNumber(row[22]);
      const rowIssues: PakWorkbookIssue[] = [
        ...(!/^\d{18}$/.test(nip)
          ? [
              {
                code: "INVALID_NIP" as const,
                sheet: SHEETS.pegawai,
                sourceRow,
                nip,
                nama,
                message: `NIP pada baris ${sourceRow} harus berisi tepat 18 digit.`,
              },
            ]
          : []),
        ...(latestAk === null
          ? [
              {
                code: "INVALID_LATEST_AK" as const,
                sheet: SHEETS.pegawai,
                sourceRow,
                nip,
                nama,
                message: `Nilai PAK 2025 pada baris ${sourceRow} bukan angka yang valid.`,
              },
            ]
          : []),
      ];

      return {
        records: [
          ...result.records,
          {
            sourceRow,
            nip,
            nipBps: text(row[1]) || null,
            nama,
            jabatan: text(row[7]),
            jenjang: text(row[8]),
            golonganKode: text(row[14]),
            nilaiPakTerbaru: latestAk,
          },
        ],
        issues: [...result.issues, ...rowIssues],
      };
    },
    { records: [], issues: [] }
  );

  const nipCounts = parsed.records.reduce(
    (counts, row) =>
      new Map(counts).set(row.nip, (counts.get(row.nip) ?? 0) + 1),
    new Map<string, number>()
  );
  const duplicateIssues = parsed.records
    .filter((row) => (nipCounts.get(row.nip) ?? 0) > 1)
    .map(
      (row): PakWorkbookIssue => ({
        code: "DUPLICATE_NIP",
        sheet: SHEETS.pegawai,
        sourceRow: row.sourceRow,
        nip: row.nip,
        nama: row.nama,
        message: `NIP ${row.nip} muncul lebih dari satu kali.`,
      })
    );

  return { records: parsed.records, issues: [...parsed.issues, ...duplicateIssues] };
}

function groupProjectionsByName(
  rows: PakProjection2026Row[]
): Map<string, PakProjection2026Row[]> {
  return rows.reduce((groups, row) => {
    const key = normalizePakEmployeeName(row.nama);
    const current = groups.get(key) ?? [];
    return new Map(groups).set(key, [...current, row]);
  }, new Map<string, PakProjection2026Row[]>());
}

export function parsePakWorkbookBuffer(
  buffer: Buffer,
  fileName: string
): ParsedPakWorkbook {
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    cellFormula: true,
  });
  const referenceRows = {
    bulan: requireRows(workbook, SHEETS.bulan),
    jafung: requireRows(workbook, SHEETS.jafung),
    nilaiSkp: requireRows(workbook, SHEETS.nilaiSkp),
    akFungsional: requireRows(workbook, SHEETS.akFungsional),
  };
  const employeeResult = parseEmployeeRows(requireRows(workbook, SHEETS.pegawai));
  const projectionResult = parseProjectionRows(
    requireRows(workbook, SHEETS.projection)
  );
  const projectionGroups = groupProjectionsByName(projectionResult.rows);
  const projectionNameGroups = projectionResult.sourceRows.reduce(
    (groups, row) => {
      const key = normalizePakEmployeeName(row.nama);
      const current = groups.get(key) ?? [];
      return new Map(groups).set(key, [...current, row]);
    },
    new Map<string, Array<{ sourceRow: number; nama: string }>>()
  );
  const employeeNames = new Set(
    employeeResult.records.map((row) => normalizePakEmployeeName(row.nama))
  );
  const employeeNameGroups = employeeResult.records.reduce((groups, row) => {
    const key = normalizePakEmployeeName(row.nama);
    const current = groups.get(key) ?? [];
    return new Map(groups).set(key, [...current, row]);
  }, new Map<string, typeof employeeResult.records>());
  const duplicateEmployeeNameIssues = [...employeeNameGroups.values()]
    .filter((group) => group.length > 1)
    .map(
      (group): PakWorkbookIssue => ({
        code: "DUPLICATE_EMPLOYEE_NAME",
        sheet: SHEETS.pegawai,
        sourceRow: group[0].sourceRow,
        nama: group[0].nama,
        message: `Nama pegawai "${group[0].nama}" ambigu pada ${group.length} baris.`,
      })
    );

  const duplicateProjectionIssues = [...projectionNameGroups.values()]
    .filter((group) => group.length > 1)
    .map(
      (group): PakWorkbookIssue => ({
        code: "DUPLICATE_PROJECTION_NAME",
        sheet: SHEETS.projection,
        sourceRow: group[0].sourceRow,
        nama: group[0].nama,
        message: `Nama proyeksi "${group[0].nama}" muncul ${group.length} kali.`,
      })
    );
  const unmatchedProjectionIssues = projectionResult.sourceRows
    .filter((row) => !employeeNames.has(normalizePakEmployeeName(row.nama)))
    .map(
      (row): PakWorkbookIssue => ({
        code: "UNMATCHED_PROJECTION_NAME",
        sheet: SHEETS.projection,
        sourceRow: row.sourceRow,
        nama: row.nama,
        message: `Nama proyeksi "${row.nama}" tidak ditemukan pada daftar pegawai.`,
      })
    );

  const records = employeeResult.records.map((row): ParsedPakEmployeeRecord => {
    const normalizedName = normalizePakEmployeeName(row.nama);
    const candidates = projectionGroups.get(normalizedName) ?? [];
    const employeeNameCount = employeeNameGroups.get(normalizedName)?.length ?? 0;
    return {
      ...row,
      proyeksi2026:
        candidates.length === 1 && employeeNameCount === 1
          ? candidates[0]
          : null,
    };
  });
  const missingProjectionIssues = records
    .filter(
      (row) =>
        row.proyeksi2026 === null &&
        !projectionGroups.has(normalizePakEmployeeName(row.nama))
    )
    .map(
      (row): PakWorkbookIssue => ({
        code: "MISSING_PROJECTION",
        sheet: SHEETS.pegawai,
        sourceRow: row.sourceRow,
        nip: row.nip,
        nama: row.nama,
        message: `Pegawai "${row.nama}" tidak memiliki baris PAK 2026.`,
      })
    );
  const anchors = records.flatMap((row) =>
    row.nilaiPakTerbaru === null
      ? []
      : [
          {
            sourceRow: row.sourceRow,
            nip: row.nip,
            nama: row.nama,
            golonganKode: row.golonganKode,
            nilaiPakTerbaru: row.nilaiPakTerbaru,
          },
        ]
  );

  return {
    source: {
      workbook: basename(fileName),
      sheet: SHEETS.pegawai,
      anchorYear: 2025,
      projectionSheet: SHEETS.projection,
      projectionYear: 2026,
    },
    anchors,
    references: {
      bulan: parseBulan(referenceRows.bulan),
      jafung: parseJafung(referenceRows.jafung),
      nilaiSkp: parseNilaiSkp(referenceRows.nilaiSkp),
      akFungsional: parseAkFungsional(referenceRows.akFungsional),
    },
    records,
    issues: [
      ...employeeResult.issues,
      ...projectionResult.issues,
      ...duplicateEmployeeNameIssues,
      ...duplicateProjectionIssues,
      ...unmatchedProjectionIssues,
      ...missingProjectionIssues,
    ],
    stats: {
      employeeRows: records.length,
      validAnchors: anchors.length,
      rejectedAnchors: records.length - anchors.length,
      pak2026Rows: projectionResult.sourceRows.length,
      uniquePak2026Names: projectionNameGroups.size,
    },
  };
}

export function parsePakWorkbookFile(path: string): ParsedPakWorkbook {
  return parsePakWorkbookBuffer(nodeFs.readFileSync(path), path);
}
