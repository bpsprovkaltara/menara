import { StatusPegawai, StatusPengisian } from "@/generated/prisma/client";
import {
  PenugasanJabatan,
  PenugasanJabatanProps,
} from "@/core/entities/PenugasanJabatan";

export interface PenugasanJabatanFilter {
  formasiJabatanId?: string;
  pegawaiId?: string;
  /** Bila `true` hanya penugasan aktif (belum punya tgl selesai). */
  aktif?: boolean;
  page?: number;
  limit?: number;
}

export interface CreatePenugasanJabatanDTO {
  id: string;
  formasiJabatanId: string;
  pegawaiId: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface UpdatePenugasanJabatanDTO {
  statusPengisian?: StatusPengisian;
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export interface PenugasanPegawaiSummary {
  id: string;
  unitKerjaId: string;
  status: StatusPegawai;
  deletedAt: Date | null;
}

export interface PenugasanFormasiSummary {
  id: string;
  satkerId: string;
  deletedAt: Date | null;
}

export interface IPenugasanJabatanRepository {
  findById(id: string): Promise<PenugasanJabatan | null>;
  findAll(
    filter: PenugasanJabatanFilter
  ): Promise<{ data: PenugasanJabatan[]; total: number }>;
  countAktifByFormasi(formasiJabatanId: string): Promise<number>;
  countAktifByPegawai(pegawaiId: string): Promise<number>;
  findPegawaiSummary(id: string): Promise<PenugasanPegawaiSummary | null>;
  findFormasiSummary(id: string): Promise<PenugasanFormasiSummary | null>;
  create(dto: CreatePenugasanJabatanDTO): Promise<PenugasanJabatan>;
  update(id: string, dto: UpdatePenugasanJabatanDTO): Promise<PenugasanJabatan>;
  delete(id: string): Promise<void>;
}

export type { PenugasanJabatanProps };
