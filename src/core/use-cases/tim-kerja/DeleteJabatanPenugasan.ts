import { IJabatanPenugasanRepository } from "@/core/repositories/IJabatanPenugasanRepository";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface DeleteJabatanPenugasanInput {
  id: string;
}

export class DeleteJabatanPenugasan {
  constructor(private readonly repo: IJabatanPenugasanRepository) {}

  async execute(input: DeleteJabatanPenugasanInput): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Jabatan penugasan dengan id "${input.id}" tidak ditemukan`),
      );
    }

    const slotAktif = await this.repo.countSlotAktif(input.id);
    if (slotAktif > 0) {
      return err(new ConflictError("Jabatan penugasan masih dipakai slot tim"));
    }

    await this.repo.softDelete(input.id);
    return ok(undefined);
  }
}
