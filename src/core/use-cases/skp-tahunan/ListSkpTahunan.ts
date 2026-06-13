import {
  ISkpTahunanRepository,
  SkpTahunanFilter,
} from "@/core/repositories/ISkpTahunanRepository";
import { SkpTahunan } from "@/core/entities/SkpTahunan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListSkpTahunanResult {
  data: SkpTahunan[];
  total: number;
}

export class ListSkpTahunan {
  constructor(private readonly repo: ISkpTahunanRepository) {}

  async execute(filter: SkpTahunanFilter = {}): Promise<Result<ListSkpTahunanResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
