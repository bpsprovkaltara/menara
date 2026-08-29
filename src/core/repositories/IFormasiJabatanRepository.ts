import { JenisJabatan } from "@/generated/prisma/client";
import {
  FormasiJabatan,
  FormasiJabatanProps,
} from "@/core/entities/FormasiJabatan";

export interface FormasiJabatanFilter {
  search?: string;
  satkerId?: string;
  jenisJabatan?: JenisJabatan;
  jenjangJabatanId?: string;
  page?: number;
  limit?: number;
}

/**
 * Nama, jenis, dan jenjang tidak lagi diterima di sini — ketiganya melekat
 * pada `Jabatan` yang ditunjuk `jabatanId`. Menyalinnya per kursi adalah asal
 * dari peta jabatan yang tidak konsisten antar satker.
 */
export interface CreateFormasiJabatanDTO {
  id: string;
  satkerId: string;
  jabatanId: string;
}

export interface UpdateFormasiJabatanDTO {
  satkerId?: string;
  jabatanId?: string;
}

export interface IFormasiJabatanRepository {
  findById(id: string): Promise<FormasiJabatan | null>;
  findAll(
    filter: FormasiJabatanFilter
  ): Promise<{ data: FormasiJabatan[]; total: number }>;
  create(dto: CreateFormasiJabatanDTO): Promise<FormasiJabatan>;
  update(id: string, dto: UpdateFormasiJabatanDTO): Promise<FormasiJabatan>;
  delete(id: string): Promise<void>;
}

export type { FormasiJabatanProps };
