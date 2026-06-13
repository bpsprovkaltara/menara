import { IDokumenKepegawaianRepository } from "@/core/repositories/IDokumenKepegawaianRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeleteDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`));
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
