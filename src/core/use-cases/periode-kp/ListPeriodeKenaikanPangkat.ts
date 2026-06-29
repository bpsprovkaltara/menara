import type { IPeriodeKenaikanPangkatRepository, PeriodeKenaikanPangkatFilter } from "@/core/repositories/IPeriodeKenaikanPangkatRepository";
import type { PeriodeKenaikanPangkat } from "@/core/entities/PeriodeKenaikanPangkat";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListPeriodeKenaikanPangkat {
  constructor(private readonly repo: IPeriodeKenaikanPangkatRepository) {}

  async execute(
    filter: PeriodeKenaikanPangkatFilter = {}
  ): Promise<Result<PeriodeKenaikanPangkat[], DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
