import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class FindPeriodePerencanaan {
  constructor(private readonly repo: IPeriodePerencanaanRepository) {}

  async execute(id: string): Promise<Result<PeriodePerencanaan, DomainError>> {
    const periode = await this.repo.findById(id);
    if (!periode) {
      return err(new NotFoundError(`Periode dengan id "${id}" tidak ditemukan`));
    }
    return ok(periode);
  }
}
