export interface PakImportSource {
  workbook: string;
  sheet: string;
  anchorYear: number;
}

export interface PakAnchorSourceRow {
  sourceRow: number;
  nip: string;
  nama: string;
  golonganKode: string;
  nilaiPakTerbaru: number;
}

export interface PakImportDataset {
  source: PakImportSource;
  anchors: PakAnchorSourceRow[];
}

export interface PakBulanReference {
  sourceRow: number;
  indeks: number;
  nama: string;
}

export interface PakJafungReference {
  sourceRow: number;
  nama: string;
  koefisienTahunan: number;
}

export interface PakNilaiSkpReference {
  sourceRow: number;
  nama: string;
  nilaiSkp: number;
  pengali: number;
}

export interface PakAkFungsionalReference {
  sourceRow: number;
  kategori: string;
  jenjang: string;
  golongan: string;
  gabungan: string;
  batasBawah: number;
  batasAtas: number;
  nilaiDasar: number;
  nilaiBatasBaru: number;
}

export interface PakProjection2026Row {
  sourceRow: number;
  nama: string;
  jabatan: string;
  jenjang: string;
  golonganKode: string;
  gabungan: string;
  koefisienTahunan: number;
  nilaiBatasBaru: number;
  predikat: string;
  pengali: number;
  akBulanan: number;
}

export interface ParsedPakEmployeeRecord {
  sourceRow: number;
  nip: string;
  nipBps: string | null;
  nama: string;
  jabatan: string;
  jenjang: string;
  golonganKode: string;
  nilaiPakTerbaru: number | null;
  proyeksi2026: PakProjection2026Row | null;
}

export type PakWorkbookIssueCode =
  | "INVALID_NIP"
  | "DUPLICATE_NIP"
  | "INVALID_LATEST_AK"
  | "INVALID_PROJECTION"
  | "DUPLICATE_PROJECTION_NAME"
  | "DUPLICATE_EMPLOYEE_NAME"
  | "UNMATCHED_PROJECTION_NAME"
  | "MISSING_PROJECTION";

export interface PakWorkbookIssue {
  code: PakWorkbookIssueCode;
  sheet: string;
  sourceRow: number;
  message: string;
  nip?: string;
  nama?: string;
}

export interface ParsedPakWorkbook extends PakImportDataset {
  source: PakImportSource & {
    projectionSheet: string;
    projectionYear: number;
  };
  references: {
    bulan: PakBulanReference[];
    jafung: PakJafungReference[];
    nilaiSkp: PakNilaiSkpReference[];
    akFungsional: PakAkFungsionalReference[];
  };
  records: ParsedPakEmployeeRecord[];
  issues: PakWorkbookIssue[];
  stats: {
    employeeRows: number;
    validAnchors: number;
    rejectedAnchors: number;
    pak2026Rows: number;
    uniquePak2026Names: number;
  };
}
