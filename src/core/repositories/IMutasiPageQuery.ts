import type { ModulPoin } from "@/generated/prisma/enums";

/** Baris daftar "Profil & Penilaian per Pegawai". */
export interface ProfilPegawaiListRow {
  id: string;
  namaLengkap: string;
  nip: string;
  unitKerjaNama: string;
  jenjangNama: string | null;
  punyaProfil: boolean;
  jumlahPenilaianMutasi: number;
  jumlahPenilaianTb: number;
}

export interface ProfilPegawaiListFilter {
  search?: string;
  satkerId?: string;
  page: number;
  pageSize: number;
}

/** Header + profil pengembangan satu pegawai untuk halaman detail mutasi. */
export interface ProfilPegawaiDetail {
  id: string;
  namaLengkap: string;
  jabatan: string;
  jenisJabatan: string | null;
  unitKerjaNama: string;
  jenjangNama: string | null;
  profil: {
    statusPasangan: string | null;
    statusOrangTua: string | null;
    pengalamanKetuaTim: boolean;
    pengelolaAnggaran: boolean;
    agenPerubahan: string | null;
    statusIst: string | null;
    statusTbIb: string | null;
  } | null;
}

export interface PenilaianPeriodeRow {
  id: string;
  periode: string;
  keterangan: string | null;
  totalPoin: number;
}

export interface ParameterPoinLabel {
  modul: ModulPoin;
  kriteria: string;
  label: string | null;
}

/**
 * Port query read-only halaman mutasi (profil pengembangan & penilaian).
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IMutasiPageQuery {
  findProfilPegawaiPage(
    filter: ProfilPegawaiListFilter
  ): Promise<{ rows: ProfilPegawaiListRow[]; total: number }>;
  /** Total profil terisi dan total pegawai aktif (belum soft-delete). */
  countProfilStats(): Promise<{ totalProfil: number; totalPegawai: number }>;
  findProfilPegawaiDetail(id: string): Promise<ProfilPegawaiDetail | null>;
  findPenilaianMutasiPaged(
    pegawaiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: PenilaianPeriodeRow[]; total: number }>;
  findPenilaianTugasBelajarPaged(
    pegawaiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: PenilaianPeriodeRow[]; total: number }>;
  /** Label dropdown profil dari tabel referensi parameter_poin. */
  listParameterPoinLabels(): Promise<ParameterPoinLabel[]>;
}
