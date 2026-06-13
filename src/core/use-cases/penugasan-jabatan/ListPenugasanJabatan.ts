import {
  IPenugasanJabatanRepository,
  PenugasanJabatanFilter,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListPenugasanJabatanResult {
  data: PenugasanJabatan[];
  total: number;
}

export class ListPenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(
    filter: PenugasanJabatanFilter = {}
  ): Promise<Result<ListPenugasanJabatanResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
