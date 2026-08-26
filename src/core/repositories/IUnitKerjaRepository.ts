import { UnitKerja, UnitKerjaProps } from "@/core/entities/UnitKerja";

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
  kepalaId?: string | null;
  sortOrder?: number;
  createdById?: string | null;
}

/**
 * `kepalaId` dan `formasiKepalaId` sengaja TIDAK ada di sini. Keduanya
 * berkonsekuensi terhadap scope data role KEPALA, jadi ditulis hanya lewat
 * `TetapkanKepalaSatker` / `TandaiSlotKepala` yang memvalidasi dan mencatat
 * audit log. Membiarkannya lewat update generik berarti semua pemeriksaan itu
 * bisa dilewati oleh satu PATCH biasa.
 */
export interface UpdateUnitKerjaDTO {
  code?: string;
  name?: string;
  level?: number;
  parentId?: string | null;
  sortOrder?: number;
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
}

export type { UnitKerjaProps };
