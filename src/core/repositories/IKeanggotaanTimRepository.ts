import { KeanggotaanTim, KeanggotaanTimProps } from "@/core/entities/KeanggotaanTim";

export interface FindByTimOpts {
  pada?: Date;
  termasukRiwayat?: boolean;
}

/**
 * Port baca-saja untuk keanggotaan tim. Mutasi keanggotaan sengaja TIDAK ada di
 * sini — semuanya bertransaksi dan ditangani use case yang menerima
 * `PrismaClient` langsung (spec §5.2/§5.3), mengikuti preseden
 * `TetapkanKepalaSatker`.
 */
export interface IKeanggotaanTimRepository {
  /** Semua keanggotaan aktif pegawai, jenis apa pun. */
  findAktifByPegawai(pegawaiId: string): Promise<KeanggotaanTim[]>;
  findPrimaryAktifByPegawai(pegawaiId: string): Promise<KeanggotaanTim | null>;
  findAktifByPegawaiDanTim(
    pegawaiId: string,
    timKerjaId: string,
  ): Promise<KeanggotaanTim | null>;
  findByTim(timKerjaId: string, opts: FindByTimOpts): Promise<KeanggotaanTim[]>;
  findRiwayatByPegawai(pegawaiId: string): Promise<RiwayatTimPegawaiRow[]>;
  findKetuaAktif(timKerjaId: string): Promise<KeanggotaanTim | null>;
}

/** Baris riwayat tim pegawai — keanggotaan + nama tim/fungsi (spec §5.3). */
export interface RiwayatTimPegawaiRow {
  keanggotaan: KeanggotaanTim;
  timNama: string;
  fungsiKode: string;
  fungsiNama: string;
}

export type { KeanggotaanTimProps };
