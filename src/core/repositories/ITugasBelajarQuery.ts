import type { ParameterPoinLike } from "@/shared/utils/skoring";

export interface ProfilPengembanganTbRow {
  pengalamanKetuaTim: boolean | null;
  pengelolaAnggaran: boolean | null;
  agenPerubahan: string | null;
  statusIst: string | null;
}

export interface PegawaiProfilTbRow {
  profilPengembangan: ProfilPengembanganTbRow | null;
}

/**
 * Port query read-only untuk skoring kelayakan tugas belajar.
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface ITugasBelajarQuery {
  /** Pegawai aktif (deletedAt null) beserta profil pengembangannya. */
  findPegawaiAktifDenganProfil(
    pegawaiId: string
  ): Promise<PegawaiProfilTbRow | null>;

  /** Seluruh parameter poin modul Tugas Belajar Ilerini (TBIB). */
  findParameterPoinTbib(): Promise<ParameterPoinLike[]>;

  /** Id seluruh pegawai aktif — target rescore batch. */
  findPegawaiAktifIds(): Promise<string[]>;
}
