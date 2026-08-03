export const APP_NAME = "Menara HR";
export const APP_VERSION = "0.1.0";

export const API_BASE = "/api/v1";
export const INTERNAL_API_BASE = "/api/internal";

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const DEFAULT_SORT_ORDER = 65535;

export const STATUS_LABELS = {
  AKTIF: "Aktif",
  CUTI: "Cuti",
  PENSIUN: "Pensiun",
  PINDAH: "Pindah",
  NON_AKTIF: "Non Aktif",
} as const;

export const JENIS_JABATAN_LABELS = {
  JPT: "Jabatan Pimpinan Tinggi",
  ADMINISTRATOR: "Administrator",
  PENGAWAS: "Pengawas",
  PELAKSANA: "Pelaksana",
  FUNGSIONAL: "Fungsional",
} as const;

export const JENIS_DOKUMEN_LABELS = {
  SK_PENGANGKATAN: "SK Pengangkatan",
  SK_MUTASI: "SK Mutasi",
  SK_PENSIUN: "SK Pensiun",
  IJAZAH: "Ijazah",
  SERTIFIKAT: "Sertifikat",
  KONTRAK: "Kontrak",
  LAINNYA: "Lainnya",
} as const;

export const ADMIN_ROLE_LABELS = {
  SUPER_ADMIN: "Superadmin",
  ADMIN: "Admin",
  KEPALA: "Kepala",
  PEGAWAI: "Pegawai",
} as const;

export const JENIS_KELAMIN_LABELS = {
  LK: "Laki-laki",
  PR: "Perempuan",
} as const;

export const STATUS_KEPEGAWAIAN_LABELS = {
  PNS: "PNS",
  CPNS: "CPNS",
  PPPK: "PPPK",
  PNS_TB: "PNS — Tugas Belajar",
} as const;

export const STATUS_PENGISIAN_LABELS = {
  DEFINITIF: "Definitif",
  PENUGASAN: "Penugasan",
  PLT: "Pelaksana Tugas (Plt)",
} as const;

export const JENIS_SATKER_LABELS = {
  PROVINSI: "Provinsi",
  KABUPATEN: "Kabupaten",
  KOTA: "Kota",
} as const;

export const JENIS_RENCANA_LABELS = {
  PROMOSI: "Promosi",
  MUTASI: "Mutasi",
  PEGAWAI_BARU: "Pegawai Baru",
  KELUAR: "Keluar",
} as const;

export const RENCANA_OVERLAY_IGNORE_LABELS = {
  pegawai_tidak_ditemukan:
    "Pegawai tidak ditemukan di himpunan tahun ini (kemungkinan sudah pensiun, keluar, atau non-aktif)",
  formasi_tidak_ditemukan: "Formasi tujuan tidak ditemukan atau sudah dihapus",
  data_tidak_valid: "Data rencana tidak valid",
} as const;
