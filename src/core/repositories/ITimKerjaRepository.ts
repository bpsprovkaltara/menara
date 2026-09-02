import type { JenisSatker } from "@/generated/prisma/client";
import { TimKerja, TimKerjaProps } from "@/core/entities/TimKerja";

export interface TimKerjaFilter {
  /** Filter satu satker: hanya definisi yang cakupannya memuat jenis satker itu. */
  unitKerjaId?: string;
  /** Scope KEPALA (subtree). [] = kosong sah. Dipakai untuk hitung jenis satker. */
  unitKerjaIds?: string[];
  jenisSatker?: JenisSatker;
  fungsiTimId?: string;
  search?: string;
  skip?: number;
  take?: number;
}

export interface CreateTimKerjaDTO {
  fungsiTimId?: string | null;
  nama: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export interface UpdateTimKerjaDTO {
  nama?: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker?: JenisSatker[];
  /** Full-set slot; adapter menambah/mencabut. Use case sudah menolak cabut yang terpakai. */
  jabatanPenugasanIds?: string[];
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export interface ITimKerjaRepository {
  findById(id: string): Promise<TimKerja | null>;
  findAll(filter: TimKerjaFilter): Promise<{ rows: TimKerja[]; total: number }>;
  create(dto: CreateTimKerjaDTO): Promise<TimKerja>;
  update(id: string, dto: UpdateTimKerjaDTO): Promise<TimKerja>;
  softDelete(id: string): Promise<void>;
  countAnggotaAktif(timKerjaId: string): Promise<number>;
  countAnggotaAktifPerSlot(timKerjaId: string, jabatanPenugasanId: string): Promise<number>;
}

export type { TimKerjaProps };
