import { IDokumenKepegawaianRepository } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class GetDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string): Promise<Result<DokumenKepegawaian, DomainError>> {
    const dokumen = await this.repo.findById(id);
    if (!dokumen) {
      return err(new NotFoundError(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`));
    }
    return ok(dokumen);
  }
}
