/**
 * Modul: Port query skoring mutasi.
 * Tanggung jawab: Kontrak baca yang dibutuhkan use case skoring mutasi —
 * profil pegawai untuk skoring, parameter poin modul MUTASI, dan daftar
 * pegawai aktif untuk rescore batch. Tulis penilaian tetap lewat
 * IPenilaianMutasiRepository.
 */

import type { ParameterPoinLike } from "@/shared/utils/skoring";

export interface PegawaiSkoringRow {
  tmtCpns: Date | null;
  statusPasangan: string | null;
  statusOrangTua: string | null;
}

export interface IMutasiQuery {
  /** Pegawai non-deleted beserta profil pengembangan; `null` = tidak ada. */
  findPegawaiUntukSkoring(pegawaiId: string): Promise<PegawaiSkoringRow | null>;
  /** Seluruh baris parameter poin modul MUTASI. */
  findParameterPoinMutasi(): Promise<ParameterPoinLike[]>;
  /** Id seluruh pegawai non-deleted. */
  findPegawaiAktifIds(): Promise<string[]>;
}
