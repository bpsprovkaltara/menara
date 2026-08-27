import { TimKerja, TimKerjaProps } from "@/core/entities/TimKerja";

export interface TimKerjaFilter {
  unitKerjaId?: string;
  /** Scope KEPALA, meniru `PegawaiFilter`; tidak menimpa `unitKerjaId`. */
  unitKerjaIds?: string[];
  fungsiTimId?: string;
  search?: string;
  skip?: number;
  take?: number;
}

export interface CreateTimKerjaDTO {
  unitKerjaId: string;
  fungsiTimId: string;
  nama?: string;
  deskripsi?: string | null;
}

export interface UpdateTimKerjaDTO {
  nama?: string;
  deskripsi?: string | null;
}

export interface ITimKerjaRepository {
  findById(id: string): Promise<TimKerja | null>;
  findAll(filter: TimKerjaFilter): Promise<{ rows: TimKerja[]; total: number }>;
  create(dto: CreateTimKerjaDTO): Promise<TimKerja>;
  update(id: string, dto: UpdateTimKerjaDTO): Promise<TimKerja>;
  softDelete(id: string): Promise<void>;
  countAnggotaAktif(timKerjaId: string): Promise<{
    total: number;
    primary: number;
    secondary: number;
  }>;
}

export type { TimKerjaProps };
