import { IFungsiTimRepository } from "@/core/repositories/IFungsiTimRepository";
import { FungsiTim } from "@/core/entities/FungsiTim";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListFungsiTim {
  constructor(private readonly repo: IFungsiTimRepository) {}

  async execute(input: { search?: string }): Promise<Result<FungsiTim[], DomainError>> {
    return ok(await this.repo.list(input));
  }
}
