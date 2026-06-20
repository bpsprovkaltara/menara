import { IPenilaianMutasiRepository } from "@/core/repositories/IPenilaianMutasiRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeletePenilaianMutasi {
  constructor(private readonly repo: IPenilaianMutasiRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(
        new NotFoundError(`Penilaian mutasi dengan id "${id}" tidak ditemukan`)
      );
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
