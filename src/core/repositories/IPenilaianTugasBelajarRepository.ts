import {
  PenilaianTugasBelajar,
  PenilaianTugasBelajarProps,
} from "@/core/entities/PenilaianTugasBelajar";

export interface PenilaianTugasBelajarFilter {
  pegawaiId?: string;
  periode?: string;
  page?: number;
  limit?: number;
}

/**
 * Hasil penilaian tugas belajar satu pegawai untuk satu periode. Bersifat
 * upsert (`@@unique([pegawaiId, periode])`).
 */
export interface SetPenilaianTugasBelajarDTO {
  pegawaiId: string;
  periode: string;
  totalPoin: number;
  jenjangTujuan: string | null;
}

export interface IPenilaianTugasBelajarRepository {
  findById(id: string): Promise<PenilaianTugasBelajar | null>;
  findAll(
    filter: PenilaianTugasBelajarFilter
  ): Promise<{ data: PenilaianTugasBelajar[]; total: number }>;
  upsert(dto: SetPenilaianTugasBelajarDTO): Promise<PenilaianTugasBelajar>;
  delete(id: string): Promise<void>;
}

export type { PenilaianTugasBelajarProps };
