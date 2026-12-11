import type { PembacaTiket } from "@/core/services/gerbang-layanan";

export interface PembacaTiketTermuat extends PembacaTiket {
  satkerId: string | null;
}

/** Fakta pegawai yang dibekukan ke surat tugas. */
export interface PegawaiPenerima {
  pegawaiId: string;
  nama: string;
  nip: string;
  golongan: string;
  jabatan: string;
  unitKerjaNama: string;
}

/** Fakta satker tiket untuk naskah: kop, kota penetapan, dan kepala saat ini. */
export interface SatkerNaskahTermuat {
  nama: string;
  kotaPenetapan: string | null;
  kepalaId: string | null;
  kepalaNama: string | null;
}

export interface IPembacaTiketQuery {
  /** `null` bila satker tidak ada atau sudah dihapus. */
  muatSatkerNaskah(satkerId: string): Promise<SatkerNaskahTermuat | null>;
  /** Pegawai AKTIF semua satker, urut nama. Tanpa `ids`: semuanya. */
  muatPegawaiAktif(ids?: readonly string[]): Promise<PegawaiPenerima[]>;
  /**
   * Membaca ulang dari DB pada setiap pemanggilan (spec §7.2). User tidak ada,
   * nonaktif, atau terhapus: `pegawaiId` dan semua flag pembuka akses `null`/`false`.
   * Status kepegawaian (misal CUTI) tidak difilter.
   */
  muatPembaca(userId: string): Promise<PembacaTiketTermuat>;
  /**
   * Kandidat yang bisa menjawab tiket provinsi (spec §7.2): setiap petugas, ditambah
   * setiap akun ber-UserRole ADMIN yang pegawainya di satker PROVINSI (`adminProvinsi`
   * dipaksa true karena bisa beralih peran, D23).
   */
  muatKandidatPenjawab(
    petugasPegawaiIds: readonly string[],
  ): Promise<PembacaTiket[]>;
}
