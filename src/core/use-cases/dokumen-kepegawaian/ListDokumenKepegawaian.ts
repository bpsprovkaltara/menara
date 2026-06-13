import { IDokumenKepegawaianRepository, DokumenKepegawaianFilter } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListDokumenKepegawaianResult {
  data: DokumenKepegawaian[];
  total: number;
}

export class ListDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(filter: DokumenKepegawaianFilter = {}): Promise<Result<ListDokumenKepegawaianResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
