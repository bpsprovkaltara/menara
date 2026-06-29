import type { IUsulanKenaikanPangkatRepository } from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, err, type Result } from "@/shared-kernel/result";

export class DeleteUsulan {
  constructor(private readonly repo: IUsulanKenaikanPangkatRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Usulan "${id}" tidak ditemukan.`));
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
