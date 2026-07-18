import { basename } from "node:path";
import { readFileSync } from "node:fs";
import * as XLSX from "@e965/xlsx";
import {
  ABK_SHEET_CODES,
  type AbkAnnualHeadcount,
  type AbkHeadcount,
  type AbkSheetCode,
  type ParsedAbkDefinitif,
  type ParsedAbkOutsidePosition,
  type ParsedAbkPosition,
  type ParsedAbkSatker,
  type ParsedAbkWorkbook,
} from "@/core/use-cases/abk/import-types";

export type { ParsedAbkWorkbook } from "@/core/use-cases/abk/import-types";

type CellValue = string | number | boolean | Date | null | undefined;
type WorkbookRow = CellValue[];

interface MutablePosition extends ParsedAbkPosition {
  isOutside: boolean;
}

const ZERO_HEADCOUNT: AbkHeadcount = {
  kebutuhan: 0,
  existing: 0,
  selisih: 0,
};

function text(value: CellValue): string {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function number(value: CellValue): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const normalized = text(value);
  if (!normalized) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function canonicalPositionName(value: CellValue): string {
  const normalized = text(value).replace(/\bTrampil\b/gi, "Terampil");
  // Kepka seed dan master formasi memakai nama resmi tanpa kata "Ahli" ini.
  if (normalized === "Arsiparis Ahli Terampil") return "Arsiparis Terampil";
  return normalized;
}

function isJumlahRow(row: WorkbookRow): boolean {
  return row.some(
    (cell) => text(cell).replace(/\s/g, "").toUpperCase() === "JUMLAH"
  );
}

function isNumberedRow(row: WorkbookRow): boolean {
  return /^\d+$/.test(text(row[0]));
}

function readHeadcount(row: WorkbookRow, offset: number): AbkHeadcount | null {
  const values = [row[offset], row[offset + 1], row[offset + 2]].map(number);
  if (values.every((value) => value === null)) return null;
  return {
    kebutuhan: values[0] ?? 0,
    existing: values[1] ?? 0,
    selisih: values[2] ?? 0,
  };
}

function addHeadcount(a: AbkHeadcount, b: AbkHeadcount): AbkHeadcount {
  return {
    kebutuhan: a.kebutuhan + b.kebutuhan,
    existing: a.existing + b.existing,
    selisih: a.selisih + b.selisih,
  };
}

function readAnnual(row: WorkbookRow): AbkAnnualHeadcount[] | null {
  const blocks = [7, 10, 13].map((offset) => readHeadcount(row, offset));
  if (blocks.every((block) => block === null)) return null;
  return blocks.map((block, index) => ({
    tahun: (2025 + index) as 2025 | 2026 | 2027,
    ...(block ?? ZERO_HEADCOUNT),
  }));
}

function addAnnual(
  current: AbkAnnualHeadcount[],
  additional: AbkAnnualHeadcount[]
): AbkAnnualHeadcount[] {
  return current.map((row, index) => ({
    tahun: row.tahun,
    ...addHeadcount(row, additional[index]),
  }));
}

function newPosition(row: WorkbookRow): MutablePosition {
  const nama = canonicalPositionName(row[1]);
  return {
    nama,
    isOutside: nama.toUpperCase() === "TUGAS BELAJAR",
    sourceRows: [],
    snapshot: ZERO_HEADCOUNT,
    tahun: [2025, 2026, 2027].map((tahun) => ({
      tahun: tahun as 2025 | 2026 | 2027,
      ...ZERO_HEADCOUNT,
    })),
    definitif: [],
  };
}

function appendRow(
  position: MutablePosition,
  row: WorkbookRow,
  sourceRow: number
): MutablePosition {
  const snapshot = readHeadcount(row, 4);
  const annual = readAnnual(row);
  const namaSumber = text(row[2]);
  const definitif: ParsedAbkDefinitif[] = namaSumber
    ? [
        ...position.definitif,
        { sourceRow, namaSumber, catatan: text(row[3]) || null },
      ]
    : position.definitif;

  return {
    ...position,
    sourceRows:
      snapshot || annual
        ? [...position.sourceRows, sourceRow]
        : position.sourceRows,
    snapshot: snapshot
      ? addHeadcount(position.snapshot, snapshot)
      : position.snapshot,
    tahun: annual ? addAnnual(position.tahun, annual) : position.tahun,
    definitif,
  };
}

function mergePosition(
  current: MutablePosition | undefined,
  additional: MutablePosition
): MutablePosition {
  if (!current) return additional;
  return {
    ...current,
    sourceRows: [...current.sourceRows, ...additional.sourceRows],
    snapshot: addHeadcount(current.snapshot, additional.snapshot),
    tahun: addAnnual(current.tahun, additional.tahun),
    definitif: [...current.definitif, ...additional.definitif],
  };
}

function parseSheet(rows: WorkbookRow[], kodeBps: AbkSheetCode): ParsedAbkSatker {
  const endIndex = rows.findIndex(isJumlahRow);
  if (endIndex < 0) {
    throw new Error(`Sheet ${kodeBps} tidak memiliki baris JU MLAH.`);
  }

  const positions: MutablePosition[] = [];
  let active: MutablePosition | null = null;

  for (let index = 5; index < endIndex; index += 1) {
    const row = rows[index];
    if (isNumberedRow(row)) {
      if (active) positions.push(active);
      active = newPosition(row);
    } else if (text(row[0])) {
      if (active) positions.push(active);
      active = null;
      continue;
    }

    if (active) active = appendRow(active, row, index + 1);
  }
  if (active) positions.push(active);

  const grouped = positions.reduce((map, position) => {
    const key = `${position.isOutside ? "outside" : "position"}:${position.nama}`;
    return new Map(map).set(key, mergePosition(map.get(key), position));
  }, new Map<string, MutablePosition>());

  const jabatan = [...grouped.values()]
    .filter((position) => !position.isOutside)
    .map((position) => ({
      nama: position.nama,
      sourceRows: position.sourceRows,
      snapshot: position.snapshot,
      tahun: position.tahun,
      definitif: position.definitif,
    }));
  const diLuarFormasi: ParsedAbkOutsidePosition[] = [...grouped.values()]
    .filter((position) => position.isOutside)
    .map((position) => ({
      jenis: "TUGAS_BELAJAR",
      sourceRows: position.sourceRows,
      tahun: position.tahun,
      definitif: position.definitif,
    }));

  return { kodeBps, jabatan, diLuarFormasi };
}

export function parseAbkWorkbookBuffer(
  buffer: Buffer,
  fileName: string
): ParsedAbkWorkbook {
  const workbook = XLSX.read(buffer, {
    type: "buffer",
    cellDates: true,
    cellFormula: true,
  });
  const parsedSheets = ABK_SHEET_CODES.map((kodeBps) => {
    const sheet = workbook.Sheets[kodeBps];
    if (!sheet) throw new Error(`Workbook tidak memiliki sheet ${kodeBps}.`);
    const rows = XLSX.utils.sheet_to_json<WorkbookRow>(sheet, {
      header: 1,
      defval: null,
      raw: true,
    });
    return { rows, satker: parseSheet(rows, kodeBps) };
  });
  const satker = parsedSheets.map((sheet) => sheet.satker);

  const allPositions = satker.flatMap((row) => [
    ...row.jabatan,
    ...row.diLuarFormasi,
  ]);
  const numberedRows = parsedSheets.reduce((total, sheet) => {
    const endIndex = sheet.rows.findIndex(isJumlahRow);
    return (
      total + sheet.rows.slice(5, endIndex).filter(isNumberedRow).length
    );
  }, 0);
  const definitifNames = allPositions.reduce(
    (total, row) => total + row.definitif.length,
    0
  );
  const tugasBelajarNames = satker
    .flatMap((row) => row.diLuarFormasi)
    .reduce((total, row) => total + row.definitif.length, 0);

  return {
    source: {
      regulation: "Kepka BPS Nomor 182 Tahun 2024",
      workbook: basename(fileName),
    },
    satker,
    stats: { numberedRows, definitifNames, tugasBelajarNames },
  };
}

export function parseAbkWorkbookFile(path: string): ParsedAbkWorkbook {
  return parseAbkWorkbookBuffer(readFileSync(path), path);
}
