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

export interface UpdateUnitKerjaDTO {
  code?: string;
  name?: string;
  level?: number;
  parentId?: string | null;
  kepalaId?: string | null;
  sortOrder?: number;
}

export interface IUnitKerjaRepository {
  findById(id: string): Promise<UnitKerja | null>;
  findByCode(code: string): Promise<UnitKerja | null>;
  findAll(filter: UnitKerjaFilter): Promise<{ data: UnitKerja[]; total: number }>;
  create(dto: CreateUnitKerjaDTO): Promise<UnitKerja>;
  update(id: string, dto: UpdateUnitKerjaDTO): Promise<UnitKerja>;
  delete(id: string): Promise<void>;
}

export type { UnitKerjaProps };
