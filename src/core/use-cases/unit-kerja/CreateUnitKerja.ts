import { randomUUID } from "crypto";
import { IUnitKerjaRepository, CreateUnitKerjaDTO } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { ConflictError } from "@/core/errors/domain-error";

export interface CreateUnitKerjaInput {
  code: string;
  name: string;
  level: number;
  parentId?: string | null;
  kepalaId?: string | null;
  sortOrder?: number;
  createdById?: string | null;
}

export class CreateUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(input: CreateUnitKerjaInput): Promise<UnitKerja> {
    const existing = await this.repo.findByCode(input.code);
    if (existing) {
      throw new ConflictError(`Unit kerja dengan kode "${input.code}" sudah ada`);
    }

    const dto: CreateUnitKerjaDTO = {
      id: randomUUID(),
      code: input.code,
      name: input.name,
      level: input.level,
      parentId: input.parentId ?? null,
      kepalaId: input.kepalaId ?? null,
      sortOrder: input.sortOrder ?? 65535,
      createdById: input.createdById ?? null,
    };

    return this.repo.create(dto);
  }
}
