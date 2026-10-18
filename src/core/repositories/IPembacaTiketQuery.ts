import type { PembacaTiket } from "@/core/services/gerbang-layanan";

export interface PembacaTiketTermuat extends PembacaTiket {
  satkerId: string | null;
}

export interface IPembacaTiketQuery {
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
