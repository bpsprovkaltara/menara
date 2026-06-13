import { IUnitKerjaRepository, UnitKerjaFilter } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListUnitKerjaResult {
  data: UnitKerja[];
  total: number;
}

export class ListUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(filter: UnitKerjaFilter = {}): Promise<Result<ListUnitKerjaResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
