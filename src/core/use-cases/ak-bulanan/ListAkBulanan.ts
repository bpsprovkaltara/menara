import {
  IAkBulananRepository,
  AkBulananFilter,
} from "@/core/repositories/IAkBulananRepository";
import { AkBulanan } from "@/core/entities/AkBulanan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListAkBulananResult {
  data: AkBulanan[];
  total: number;
}

export class ListAkBulanan {
  constructor(private readonly repo: IAkBulananRepository) {}

  async execute(
    filter: AkBulananFilter = {}
  ): Promise<Result<ListAkBulananResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
