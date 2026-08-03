import {
  IRencanaPenugasanRepository,
  RencanaPenugasanFilter,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListRencanaPenugasanResult {
  data: RencanaPenugasan[];
  total: number;
}

export class ListRencanaPenugasan {
  constructor(private readonly repo: IRencanaPenugasanRepository) {}

  async execute(
    filter: RencanaPenugasanFilter = {}
  ): Promise<Result<ListRencanaPenugasanResult, DomainError>> {
    // Scope KEPALA kosong ([]) berarti tidak ada unit yang dipimpin — hasil
    // kosong eksplisit, JANGAN diteruskan ke repository (yang akan
    // membacanya sebagai "tanpa filter" alias tanpa batas).
    if (filter.satkerIds && filter.satkerIds.length === 0) {
      return ok({ data: [], total: 0 });
    }
    return ok(await this.repo.findAll(filter));
  }
}
