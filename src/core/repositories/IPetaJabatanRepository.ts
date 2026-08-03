import type {
  JenisJabatan,
  StatusKepegawaian,
  StatusPengisian,
} from "@/generated/prisma/enums";

export interface PetaJabatanSatkerSnapshot {
  id: string;
  kode: string | null;
  nama: string;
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
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: string | null;
  kebutuhan: number;
  existing: number;
  penugasan: PetaJabatanPenugasanSnapshot[];
  /**
   * Stage 3 (proyeksi multi-tahun): apakah formasi ini punya baris
   * `KebutuhanPegawai` untuk tahun yang diminta — beda dengan
   * `kebutuhan === 0`, yang berarti barisnya ADA tapi bernilai nol.
   * Konsumen lama (PetaJabatan, RekapSelisih) tidak memakai field ini.
   */
  adaKebutuhanTahunIni: boolean;
}

export interface PetaJabatanPegawaiSnapshot {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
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
  formasi: PetaJabatanFormasiSnapshot[];
  pegawai: PetaJabatanPegawaiSnapshot[];
  conflicts: PetaJabatanConflictSnapshot[];
}

export interface IPetaJabatanRepository {
  findTahunTersedia(): Promise<number[]>;
  loadSnapshot(tahun: number): Promise<PetaJabatanSnapshot>;
}
