import {
  PenilaianMutasi,
  PenilaianMutasiProps,
} from "@/core/entities/PenilaianMutasi";

export interface PenilaianMutasiFilter {
  pegawaiId?: string;
  periode?: string;
  page?: number;
  limit?: number;
}

/**
 * Hasil penilaian mutasi satu pegawai untuk satu periode. Bersifat upsert
 * (`@@unique([pegawaiId, periode])`) — menilai ulang menimpa hasil sebelumnya.
 */
export interface SetPenilaianMutasiDTO {
  pegawaiId: string;
  periode: string;
  totalPoin: number;
  jenisMutasi: string | null;
  pengajuanMutasi: string | null;
}

export interface IPenilaianMutasiRepository {
  findById(id: string): Promise<PenilaianMutasi | null>;
  findAll(
    filter: PenilaianMutasiFilter
  ): Promise<{ data: PenilaianMutasi[]; total: number }>;
  upsert(dto: SetPenilaianMutasiDTO): Promise<PenilaianMutasi>;
  delete(id: string): Promise<void>;
}

export type { PenilaianMutasiProps };
