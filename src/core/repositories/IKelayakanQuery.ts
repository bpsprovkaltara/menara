import type { ModulPoin } from "@/generated/prisma/enums";

export interface KelayakanBarisRow {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  unitKerjaNama: string;
  totalPoin: number;
  /** jenisMutasi (MUTASI) atau jenjangTujuan (TBIB). */
  keterangan: string | null;
}

/**
 * Port query read-only untuk daftar kelayakan berperingkat.
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IKelayakanQuery {
  /**
   * Baris penilaian satu modul untuk satu periode, totalPoin tertinggi
   * lebih dulu lalu nama lengkap; `unitKerjaIds` kosong = semua satker.
   */
  findRanking(
    modul: ModulPoin,
    periode: string,
    unitKerjaIds?: string[]
  ): Promise<KelayakanBarisRow[]>;

  /**
   * Periode yang punya penilaian (mutasi atau tugas belajar) untuk pegawai
   * di unit kerja tertentu — gabungan distinct kedua tabel, terbaru dulu.
   * Tanpa `unitKerjaIds`: semua pegawai.
   */
  listPeriodePenilaian(unitKerjaIds?: string[]): Promise<string[]>;
}
