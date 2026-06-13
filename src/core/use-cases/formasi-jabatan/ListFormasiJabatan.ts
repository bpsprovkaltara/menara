import {
  IFormasiJabatanRepository,
  FormasiJabatanFilter,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListFormasiJabatanResult {
  data: FormasiJabatan[];
  total: number;
}

export class ListFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(
    filter: FormasiJabatanFilter = {}
  ): Promise<Result<ListFormasiJabatanResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
