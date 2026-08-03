import { JenisRencana, StatusPegawai } from "@/generated/prisma/client";
import {
  RencanaPenugasan,
  RencanaPenugasanProps,
} from "@/core/entities/RencanaPenugasan";

export interface RencanaPenugasanFilter {
  tahun?: number;
  jenis?: JenisRencana;
  /**
   * Scope KEPALA (subtree unit). Aturan satu ujung: baris terlihat kalau
   * `formasiJabatan.satkerId` ATAU `pegawai.unitKerjaId` ada di dalamnya.
   * Array kosong harus menghasilkan hasil kosong eksplisit — jangan
   * diteruskan ke repository sebagai filter tanpa batas.
   */
  satkerIds?: string[];
  page?: number;
  limit?: number;
}

export interface CreateRencanaPenugasanDTO {
  id: string;
  tahun: number;
  jenis: JenisRencana;
  pegawaiId: string | null;
  formasiJabatanId: string | null;
  tanggalEfektif: Date | null;
  jumlah: number;
  catatan: string | null;
  createdById: string | null;
}

export interface UpdateRencanaPenugasanDTO {
  tahun?: number;
  tanggalEfektif?: Date | null;
  jumlah?: number;
  catatan?: string | null;
}

export interface RencanaPegawaiSummary {
  id: string;
  unitKerjaId: string;
  status: StatusPegawai;
  deletedAt: Date | null;
}

export interface RencanaFormasiSummary {
  id: string;
  satkerId: string;
  deletedAt: Date | null;
}

export interface IRencanaPenugasanRepository {
  findById(id: string): Promise<RencanaPenugasan | null>;
  findAll(
    filter: RencanaPenugasanFilter
  ): Promise<{ data: RencanaPenugasan[]; total: number }>;
  findPegawaiSummary(id: string): Promise<RencanaPegawaiSummary | null>;
  findFormasiSummary(id: string): Promise<RencanaFormasiSummary | null>;
  create(dto: CreateRencanaPenugasanDTO): Promise<RencanaPenugasan>;
  update(id: string, dto: UpdateRencanaPenugasanDTO): Promise<RencanaPenugasan>;
  delete(id: string): Promise<void>;
}

export type { RencanaPenugasanProps };
