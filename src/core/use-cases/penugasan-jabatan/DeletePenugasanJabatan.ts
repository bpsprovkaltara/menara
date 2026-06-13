import { IPenugasanJabatanRepository } from "@/core/repositories/IPenugasanJabatanRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeletePenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Penugasan jabatan dengan id "${id}" tidak ditemukan`));
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
