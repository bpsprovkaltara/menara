import {
  IPenilaianMutasiRepository,
  PenilaianMutasiFilter,
} from "@/core/repositories/IPenilaianMutasiRepository";
import { PenilaianMutasi } from "@/core/entities/PenilaianMutasi";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListPenilaianMutasiResult {
  data: PenilaianMutasi[];
  total: number;
}

export class ListPenilaianMutasi {
  constructor(private readonly repo: IPenilaianMutasiRepository) {}

  async execute(
    filter: PenilaianMutasiFilter = {}
  ): Promise<Result<ListPenilaianMutasiResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
