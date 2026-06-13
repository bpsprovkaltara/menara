import { IDokumenKepegawaianRepository, UpdateDokumenKepegawaianDTO } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdateDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string, data: UpdateDokumenKepegawaianDTO): Promise<Result<DokumenKepegawaian, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`));
    }
    return ok(await this.repo.update(id, data));
  }
}
