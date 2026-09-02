import { IJabatanPenugasanRepository } from "@/core/repositories/IJabatanPenugasanRepository";
import { JabatanPenugasan } from "@/core/entities/JabatanPenugasan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListJabatanPenugasan {
  constructor(private readonly repo: IJabatanPenugasanRepository) {}

  async execute(input: {
    search?: string;
  }): Promise<Result<JabatanPenugasan[], DomainError>> {
    return ok(await this.repo.list(input));
  }
}
