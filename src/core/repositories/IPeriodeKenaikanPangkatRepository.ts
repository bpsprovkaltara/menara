import type { PeriodeKenaikanPangkat, PeriodeKenaikanPangkatProps } from "@/core/entities/PeriodeKenaikanPangkat";

export interface PeriodeKenaikanPangkatFilter {
  tahun?: number;
  aktif?: boolean;
}

export interface UpsertPeriodeKenaikanPangkatDTO {
  id?: string;
  tahun: number;
  nama: string;
  tanggalEfektif: Date;
  aktif: boolean;
  catatan: string | null;
  createdBy: string | null;
}

export interface IPeriodeKenaikanPangkatRepository {
  findAll(filter: PeriodeKenaikanPangkatFilter): Promise<PeriodeKenaikanPangkat[]>;
  findById(id: string): Promise<PeriodeKenaikanPangkat | null>;
  save(dto: UpsertPeriodeKenaikanPangkatDTO): Promise<PeriodeKenaikanPangkat>;
  delete(id: string): Promise<void>;
}

export type { PeriodeKenaikanPangkatProps };
