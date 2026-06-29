import type { IPeriodeKenaikanPangkatRepository } from "@/core/repositories/IPeriodeKenaikanPangkatRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeletePeriodeKenaikanPangkat {
  constructor(private readonly repo: IPeriodeKenaikanPangkatRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(
        new NotFoundError(`Periode kenaikan pangkat "${id}" tidak ditemukan`)
      );
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
