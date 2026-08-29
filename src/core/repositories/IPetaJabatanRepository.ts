import type {
  JenisJabatan,
  StatusKepegawaian,
  StatusPengisian,
} from "@/generated/prisma/enums";

export interface PetaJabatanSatkerSnapshot {
  id: string;
  kode: string | null;
  nama: string;
  /**
   * Formasi yang ditandai sebagai jabatan kepala satker ini. Hanya baris itu
   * yang boleh memicu penetapan kepala dari peta jabatan.
   */
  formasiKepalaId: string | null;
  /**
   * Kepala satker tercatat saat ini — penentu scope data role KEPALA. Dibawa
   * ke sini supaya view bisa menandai ketimpangan antara kepala tercatat dan
   * pengisi slot kepala yang sebenarnya.
   */
  kepalaId: string | null;
}

export interface PetaJabatanPenugasanSnapshot {
  id: string;
  pegawaiId: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface PetaJabatanFormasiSnapshot {
  id: string;
  satkerId: string;
  /** Tautan katalog — dipakai form edit dan pencocokan pegawai. */
  jabatanId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  /** Id mentah `JenjangJabatan` — dibutuhkan form edit formasi; nama ada di `jenjangJabatan`. */
  jenjangJabatanId: string | null;
  jenjangJabatan: string | null;
  kebutuhan: number;
  existing: number;
  penugasan: PetaJabatanPenugasanSnapshot[];
  /**
   * Stage 3 (proyeksi multi-tahun): apakah formasi ini punya baris
   * `KebutuhanPegawai` untuk tahun yang diminta — beda dengan
   * `kebutuhan === 0`, yang berarti barisnya ADA tapi bernilai nol.
   */
  adaKebutuhanTahunIni: boolean;
}

export interface PetaJabatanPegawaiSnapshot {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  /** Tautan katalog; `null` bila teks jabatannya bukan nama jabatan. */
  jabatanId: string | null;
  statusKepegawaian: StatusKepegawaian | null;
  /**
   * Stage 3 (proyeksi multi-tahun/BUP): dipakai `ProyeksiPerencanaan` untuk
   * mengeluarkan pegawai yang pensiun sebelum tahun target. Konsumen lama
   * (PetaJabatan) tidak memakai field ini.
   */
  tanggalLahir: Date | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: string | null;
}

export interface PetaJabatanConflictSnapshot {
  nip: string;
  kodeBpsSumber: string;
  namaJabatanSumber: string;
}

export interface PetaJabatanSnapshot {
  satker: PetaJabatanSatkerSnapshot[];
  /** Daftar jenjang tersedia — untuk options form formasi. */
  jenjang: Array<{ id: string; nama: string }>;
  /** Katalog jabatan aktif — options form formasi. */
  jabatan: Array<{ id: string; nama: string; keterangan: string }>;
  formasi: PetaJabatanFormasiSnapshot[];
  pegawai: PetaJabatanPegawaiSnapshot[];
  conflicts: PetaJabatanConflictSnapshot[];
}

/**
 * Bagian snapshot yang sama untuk semua tahun proyeksi — satker, jenjang,
 * pegawai aktif, conflicts, dan formasi (inti + penugasan saat ini).
 * `kebutuhan`/`existing`/`adaKebutuhanTahunIni` sengaja TIDAK ada di sini
 * karena bervariasi per tahun — lihat {@link KebutuhanPegawaiSnapshot}.
 */
export interface PetaJabatanBaseline {
  satker: PetaJabatanSatkerSnapshot[];
  jenjang: Array<{ id: string; nama: string }>;
  jabatan: Array<{ id: string; nama: string; keterangan: string }>;
  formasi: Array<
    Omit<
      PetaJabatanFormasiSnapshot,
      "kebutuhan" | "existing" | "adaKebutuhanTahunIni"
    >
  >;
  pegawai: PetaJabatanPegawaiSnapshot[];
  conflicts: PetaJabatanConflictSnapshot[];
}

/** Bagian snapshot yang bervariasi per tahun — kebutuhan pegawai per formasi. */
export interface KebutuhanPegawaiSnapshot {
  /** key: formasiJabatanId */
  byFormasiId: Map<
    string,
    { kebutuhan: number; existing: number; adaKebutuhanTahunIni: boolean }
  >;
}

export interface IPetaJabatanRepository {
  findTahunTersedia(): Promise<number[]>;
  loadSnapshot(tahun: number): Promise<PetaJabatanSnapshot>;
  /** Dipanggil sekali, dipakai ulang lintas tahun proyeksi. */
  loadBaseline(): Promise<PetaJabatanBaseline>;
  /** Bagian year-varying — dipanggil per tahun (bisa paralel). */
  loadKebutuhanForYear(tahun: number): Promise<KebutuhanPegawaiSnapshot>;
}
