import { SkpTahunan, SkpTahunanProps } from "@/core/entities/SkpTahunan";

export interface SkpTahunanFilter {
  pegawaiId?: string;
  tahun?: number;
  page?: number;
  limit?: number;
}

/**
 * Penetapan predikat SKP satu pegawai untuk satu tahun. Bersifat upsert —
 * satu pegawai hanya punya satu predikat per tahun (`@@unique([pegawaiId, tahun])`).
 */
export interface SetSkpTahunanDTO {
  pegawaiId: string;
  tahun: number;
  predikatSkpId: string;
}

export interface ISkpTahunanRepository {
  findById(id: string): Promise<SkpTahunan | null>;
  findAll(
    filter: SkpTahunanFilter
  ): Promise<{ data: SkpTahunan[]; total: number }>;
  upsert(dto: SetSkpTahunanDTO): Promise<SkpTahunan>;
  delete(id: string): Promise<void>;
}

export type { SkpTahunanProps };
