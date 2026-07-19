export const ABK_SHEET_CODES = [
  "6500",
  "6501",
  "6502",
  "6503",
  "6504",
  "6571",
] as const;

export type AbkSheetCode = (typeof ABK_SHEET_CODES)[number];
export type AbkYear = 2025 | 2026 | 2027;
export type AbkMatchStatus =
  | "EXACT"
  | "OVERRIDE"
  | "SATKER_CONFLICT"
  | "UNMATCHED";

export interface AbkHeadcount {
  kebutuhan: number;
  existing: number;
  selisih: number;
}

export interface AbkAnnualHeadcount extends AbkHeadcount {
  tahun: AbkYear;
}

export interface ParsedAbkDefinitif {
  sourceRow: number;
  namaSumber: string;
  catatan: string | null;
}

export interface MatchedAbkDefinitif extends ParsedAbkDefinitif {
  matchStatus: AbkMatchStatus;
  nip?: string;
}

export interface ParsedAbkPosition<
  TDefinitif extends ParsedAbkDefinitif = ParsedAbkDefinitif,
> {
  nama: string;
  sourceRows: number[];
  snapshot: AbkHeadcount;
  tahun: AbkAnnualHeadcount[];
  definitif: TDefinitif[];
}

export interface ParsedAbkOutsidePosition<
  TDefinitif extends ParsedAbkDefinitif = ParsedAbkDefinitif,
> {
  jenis: "TUGAS_BELAJAR";
  sourceRows: number[];
  tahun: AbkAnnualHeadcount[];
  definitif: TDefinitif[];
}

export interface ParsedAbkSatker<
  TDefinitif extends ParsedAbkDefinitif = ParsedAbkDefinitif,
> {
  kodeBps: AbkSheetCode;
  jabatan: ParsedAbkPosition<TDefinitif>[];
  diLuarFormasi: ParsedAbkOutsidePosition<TDefinitif>[];
}

export interface ParsedAbkWorkbook {
  source: {
    regulation: string;
    workbook: string;
  };
  satker: ParsedAbkSatker[];
  stats: {
    numberedRows: number;
    definitifNames: number;
    tugasBelajarNames: number;
  };
}

export interface AbkSatkerConflict {
  kodeBpsSumber: AbkSheetCode;
  sourceRow: number;
  namaSumber: string;
  namaJabatanSumber: string;
  nip: string;
  kodeBpsPegawai: AbkSheetCode;
}

export interface MatchedAbkWorkbook {
  source: ParsedAbkWorkbook["source"];
  satker: ParsedAbkSatker<MatchedAbkDefinitif>[];
  conflicts: AbkSatkerConflict[];
  stats: {
    exact: number;
    override: number;
    satkerConflict: number;
    unmatched: number;
  };
}
