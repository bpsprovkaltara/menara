import {
  IPenetapanPakRepository,
  PenetapanPakFilter,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListPenetapanPakResult {
  data: PenetapanPak[];
  total: number;
}

export class ListPenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(
    filter: PenetapanPakFilter = {}
  ): Promise<Result<ListPenetapanPakResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
