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

export interface CreateFormasiJabatanDTO {
  id: string;
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
}

export interface UpdateFormasiJabatanDTO {
  satkerId?: string;
  namaJabatan?: string;
  jenisJabatan?: JenisJabatan;
  jenjangJabatanId?: string | null;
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
