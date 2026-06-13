import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class GetUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string): Promise<Result<UnitKerja, DomainError>> {
    const unitKerja = await this.repo.findById(id);
    if (!unitKerja) {
      return err(new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`));
    }
    return ok(unitKerja);
  }
}
