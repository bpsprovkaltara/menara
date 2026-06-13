import { IRiwayatJabatanRepository } from "@/core/repositories/IRiwayatJabatanRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeleteRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Riwayat jabatan dengan id "${id}" tidak ditemukan`));
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
