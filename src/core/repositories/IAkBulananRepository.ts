import { AkBulanan, AkBulananProps } from "@/core/entities/AkBulanan";
import type { SumberAk } from "@/generated/prisma/client";

export interface AkBulananFilter {
  pegawaiId?: string;
  tahun?: number;
  bulan?: number;
  page?: number;
  limit?: number;
}

/**
 * Upsert capaian AK satu pegawai untuk satu bulan. Bersifat upsert —
 * satu baris per `(pegawaiId, tahun, bulan)`. `akFinal`/`sumberAk` di-denormalize
 * (dihitung di use case lewat `hitungAkFinal`).
 */
export interface UpsertAkBulananDTO {
  pegawaiId: string;
  tahun: number;
  bulan: number;
  predikatSkpId: string | null;
  akManual: number | null;
  akFinal: number;
  sumberAk: SumberAk;
  catatan: string | null;
  createdBy: string | null;
}

export interface IAkBulananRepository {
  findById(id: string): Promise<AkBulanan | null>;
  findAll(filter: AkBulananFilter): Promise<{ data: AkBulanan[]; total: number }>;
  upsert(dto: UpsertAkBulananDTO): Promise<AkBulanan>;
  delete(id: string): Promise<void>;
}

export type { AkBulananProps };
