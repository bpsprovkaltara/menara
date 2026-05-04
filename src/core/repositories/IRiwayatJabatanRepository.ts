import { RiwayatJabatan, RiwayatJabatanProps } from "@/core/entities/RiwayatJabatan";

export interface RiwayatJabatanFilter {
  pegawaiId?: string;
  unitKerjaId?: string;
  page?: number;
  limit?: number;
}

export interface CreateRiwayatJabatanDTO {
  id: string;
  pegawaiId: string;
  unitKerjaId: string;
  jabatan: string;
  golongan?: string | null;
  tglMulai: Date;
  tglSelesai?: Date | null;
  keterangan?: string | null;
}

export interface UpdateRiwayatJabatanDTO {
  unitKerjaId?: string;
  jabatan?: string;
  golongan?: string | null;
  tglMulai?: Date;
  tglSelesai?: Date | null;
  keterangan?: string | null;
}

export interface IRiwayatJabatanRepository {
  findById(id: string): Promise<RiwayatJabatan | null>;
  findAll(filter: RiwayatJabatanFilter): Promise<{ data: RiwayatJabatan[]; total: number }>;
  create(dto: CreateRiwayatJabatanDTO): Promise<RiwayatJabatan>;
  update(id: string, dto: UpdateRiwayatJabatanDTO): Promise<RiwayatJabatan>;
  delete(id: string): Promise<void>;
}

export type { RiwayatJabatanProps };
