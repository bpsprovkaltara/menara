import {
  IPenilaianTugasBelajarRepository,
  PenilaianTugasBelajarFilter,
} from "@/core/repositories/IPenilaianTugasBelajarRepository";
import { PenilaianTugasBelajar } from "@/core/entities/PenilaianTugasBelajar";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListPenilaianTugasBelajarResult {
  data: PenilaianTugasBelajar[];
  total: number;
}

export class ListPenilaianTugasBelajar {
  constructor(private readonly repo: IPenilaianTugasBelajarRepository) {}

  async execute(
    filter: PenilaianTugasBelajarFilter = {}
  ): Promise<Result<ListPenilaianTugasBelajarResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
