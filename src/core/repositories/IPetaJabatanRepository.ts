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
}

export interface PetaJabatanPegawaiSnapshot {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  statusKepegawaian: StatusKepegawaian | null;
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
