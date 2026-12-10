import { UnitKerja, UnitKerjaProps } from "@/core/entities/UnitKerja";
import type { JenisSatker } from "@/generated/prisma/enums";

export interface UnitKerjaFilter {
  search?: string;
  parentId?: string | null;
  level?: number;
  page?: number;
  limit?: number;
}

export interface CreateUnitKerjaDTO {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId?: string | null;
  sortOrder?: number;
  kodeBps: string;
  kodeOrg: string;
  jenisSatker: JenisSatker;
  wilayah: string;
  jabatanKepalaId: string;
  createdById?: string | null;
}

/**
 * `kepalaId` sengaja TIDAK ada di sini. Kolom itu menentukan scope data role
 * KEPALA, jadi ditulis hanya lewat `TetapkanKepalaUnit` yang memvalidasi dan
 * mencatat audit log. Membiarkannya lewat update generik berarti semua
 * pemeriksaan itu bisa dilewati oleh satu PATCH biasa.
 */
export interface UpdateUnitKerjaDTO {
  code?: string;
  name?: string;
  level?: number;
  parentId?: string | null;
  sortOrder?: number;
  wilayah?: string;
  /** Divalidasi use case: jabatan aktif berflag pimpinanUnit. */
  jabatanKepalaId?: string;
  kotaPenetapan?: string | null;
}

export interface UnitKerjaDependents {
  hasChildUnit: boolean;
  hasPegawai: boolean;
}

export interface IUnitKerjaRepository {
  findById(id: string): Promise<UnitKerja | null>;
  findByCode(code: string): Promise<UnitKerja | null>;
  findAll(filter: UnitKerjaFilter): Promise<{ data: UnitKerja[]; total: number }>;
  create(dto: CreateUnitKerjaDTO): Promise<UnitKerja>;
  update(id: string, dto: UpdateUnitKerjaDTO): Promise<UnitKerja>;
  delete(id: string): Promise<void>;
  findActiveDependents(id: string): Promise<UnitKerjaDependents>;
  findJabatanUntukKepalaUnit(
    id: string
  ): Promise<{ id: string; aktif: boolean; pimpinanUnit: boolean } | null>;
}

export type { UnitKerjaProps };
