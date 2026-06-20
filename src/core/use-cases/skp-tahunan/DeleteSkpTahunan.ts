import { ISkpTahunanRepository } from "@/core/repositories/ISkpTahunanRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeleteSkpTahunan {
  constructor(private readonly repo: ISkpTahunanRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(
        new NotFoundError(`SKP tahunan dengan id "${id}" tidak ditemukan`)
      );
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
