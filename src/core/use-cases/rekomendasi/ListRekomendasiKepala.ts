import type {
  IRekomendasiKepalaRepository,
  RekomendasiKepalaFilter,
} from "@/core/repositories/IRekomendasiKepalaRepository";
import type { RekomendasiKepala } from "@/core/entities/RekomendasiKepala";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListRekomendasiKepala {
  constructor(private readonly repo: IRekomendasiKepalaRepository) {}

  async execute(
    filter: RekomendasiKepalaFilter = {}
  ): Promise<Result<RekomendasiKepala[], DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
