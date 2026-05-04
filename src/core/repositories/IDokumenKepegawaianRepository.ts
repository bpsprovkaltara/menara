import { JenisDokumen } from "@/generated/prisma/client";
import { DokumenKepegawaian, DokumenKepegawaianProps } from "@/core/entities/DokumenKepegawaian";

export interface DokumenKepegawaianFilter {
  pegawaiId?: string;
  jenis?: JenisDokumen;
  page?: number;
  limit?: number;
}

export interface CreateDokumenKepegawaianDTO {
  id: string;
  pegawaiId: string;
  uploadedById?: string | null;
  jenis: JenisDokumen;
  nama: string;
  fileUrl: string;
  fileSize?: number | null;
  mimeType?: string | null;
  keterangan?: string | null;
}

export interface UpdateDokumenKepegawaianDTO {
  jenis?: JenisDokumen;
  nama?: string;
  fileUrl?: string;
  fileSize?: number | null;
  mimeType?: string | null;
  keterangan?: string | null;
}

export interface IDokumenKepegawaianRepository {
  findById(id: string): Promise<DokumenKepegawaian | null>;
  findAll(filter: DokumenKepegawaianFilter): Promise<{ data: DokumenKepegawaian[]; total: number }>;
  create(dto: CreateDokumenKepegawaianDTO): Promise<DokumenKepegawaian>;
  update(id: string, dto: UpdateDokumenKepegawaianDTO): Promise<DokumenKepegawaian>;
  delete(id: string): Promise<void>;
}

export type { DokumenKepegawaianProps };
