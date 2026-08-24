import {
  PeriodePerencanaan,
  PeriodePerencanaanProps,
} from "@/core/entities/PeriodePerencanaan";

export interface CreatePeriodePerencanaanDTO {
  id: string;
  tahun: number;
  semester: number;
  tanggalMulai: Date;
  tanggalSelesai: Date;
}

export interface IPeriodePerencanaanRepository {
  findById(id: string): Promise<PeriodePerencanaan | null>;
  /** Periode `finalisasiPada IS NULL` paling awal (tahun, semester). */
  findActive(): Promise<PeriodePerencanaan | null>;
  findByTahunSemester(
    tahun: number,
    semester: number
  ): Promise<PeriodePerencanaan | null>;
  create(dto: CreatePeriodePerencanaanDTO): Promise<PeriodePerencanaan>;
  finalisasi(
    id: string,
    olehId: string,
    pada: Date
  ): Promise<PeriodePerencanaan>;
  list(): Promise<PeriodePerencanaan[]>;
}

export type { PeriodePerencanaanProps };
