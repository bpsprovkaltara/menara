import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListPeriodePerencanaan {
  constructor(private readonly repo: IPeriodePerencanaanRepository) {}

  async execute(): Promise<Result<PeriodePerencanaan[], DomainError>> {
    return ok(await this.repo.list());
  }
}
