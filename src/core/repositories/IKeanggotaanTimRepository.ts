import { KeanggotaanTim, KeanggotaanTimProps } from "@/core/entities/KeanggotaanTim";

export interface FindByTimOpts {
  pada?: Date;
  termasukRiwayat?: boolean;
}

/**
 * Port baca-saja untuk keanggotaan tim. Mutasi keanggotaan sengaja TIDAK ada di
 * sini — semuanya bertransaksi dan ditangani use case yang menerima
 * `PrismaClient` langsung (spec §5.2/§5.3), mengikuti preseden
 * `TetapkanKepalaUnit`.
 */
export interface IKeanggotaanTimRepository {
  /** Semua keanggotaan aktif pegawai. */
  findAktifByPegawai(pegawaiId: string): Promise<KeanggotaanTim[]>;
  findAktifByPegawaiTimSatker(
    pegawaiId: string,
    timKerjaId: string,
    unitKerjaId: string,
  ): Promise<KeanggotaanTim | null>;
  findByTim(timKerjaId: string, opts: FindByTimOpts): Promise<KeanggotaanTim[]>;
  findRiwayatByPegawai(pegawaiId: string): Promise<RiwayatTimPegawaiRow[]>;
  /** Seluruh keanggotaan satu tim (termasuk tertutup), urut tglMulai desc. */
  findRiwayatByTim(timKerjaId: string): Promise<RiwayatTimRow[]>;
  findAktifByTimDanJabatanPenugasan(
    timKerjaId: string,
    jabatanPenugasanId: string,
  ): Promise<KeanggotaanTim[]>;
  /**
   * Ketua lain yang berlaku pada tanggal acuan. Batas mulai/selesai inklusif,
   * mengikuti `KeanggotaanTim.berlakuPada` (tanggal kalender Asia/Makassar).
   */
  findKetuaAktifPada(
    timKerjaId: string,
    unitKerjaId: string,
    kecualiPegawaiId: string,
    pada: Date,
  ): Promise<KeanggotaanTim | null>;
}

/** Baris riwayat tim pegawai — keanggotaan + nama tim/fungsi/satker/slot. */
export interface RiwayatTimPegawaiRow {
  keanggotaan: KeanggotaanTim;
  timNama: string;
  fungsiKode: string | null;
  fungsiNama: string | null;
  satkerNama: string;
  jabatanPenugasanNama: string;
}

/** Baris riwayat keanggotaan satu tim — keanggotaan + nama pegawai/satker/slot. */
export interface RiwayatTimRow {
  keanggotaan: KeanggotaanTim;
  pegawaiNama: string;
  satkerNama: string;
  jabatanPenugasanNama: string;
}

export type { KeanggotaanTimProps };
