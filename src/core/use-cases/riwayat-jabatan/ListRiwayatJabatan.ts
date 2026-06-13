import { IRiwayatJabatanRepository, RiwayatJabatanFilter } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListRiwayatJabatanResult {
  data: RiwayatJabatan[];
  total: number;
}

export class ListRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(filter: RiwayatJabatanFilter = {}): Promise<Result<ListRiwayatJabatanResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
