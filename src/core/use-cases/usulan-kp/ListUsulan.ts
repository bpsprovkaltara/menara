import type {
  IUsulanKenaikanPangkatRepository,
  UsulanKenaikanPangkatFilter,
} from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListUsulanResult {
  data: UsulanKenaikanPangkat[];
  total: number;
}

export class ListUsulan {
  constructor(private readonly repo: IUsulanKenaikanPangkatRepository) {}

  async execute(
    filter: UsulanKenaikanPangkatFilter = {}
  ): Promise<Result<ListUsulanResult, DomainError>> {
    return ok(await this.repo.findAll(filter));
  }
}
