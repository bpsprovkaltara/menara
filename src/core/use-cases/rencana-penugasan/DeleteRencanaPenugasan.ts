import { IRencanaPenugasanRepository } from "@/core/repositories/IRencanaPenugasanRepository";
import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { periodeTerkunciError } from "./guard-periode-terbuka";

export class DeleteRencanaPenugasan {
  constructor(
    private readonly repo: IRencanaPenugasanRepository,
    private readonly periodeRepo: IPeriodePerencanaanRepository
  ) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Rencana penugasan dengan id "${id}" tidak ditemukan`));
    }

    if (existing.periodeId) {
      const periode = await this.periodeRepo.findById(existing.periodeId);
      const lockedError = periodeTerkunciError(periode);
      if (lockedError) return err(lockedError);
    }

    await this.repo.delete(id);
    return ok(undefined);
  }
}
