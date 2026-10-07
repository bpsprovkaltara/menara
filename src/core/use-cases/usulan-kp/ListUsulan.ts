import type {
  IUsulanKpStore,
  UsulanKenaikanPangkatFilter,
} from "@/core/repositories/IUsulanKpStore";
import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListUsulanResult {
  data: UsulanKenaikanPangkat[];
  total: number;
}

export class ListUsulan {
  constructor(private readonly store: IUsulanKpStore) {}

  async execute(
    filter: UsulanKenaikanPangkatFilter = {}
  ): Promise<Result<ListUsulanResult, DomainError>> {
    return ok(await this.store.findAll(filter));
  }
}
