import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { NotFoundError } from "@/core/errors/domain-error";

export class GetUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string): Promise<UnitKerja> {
    const unitKerja = await this.repo.findById(id);
    if (!unitKerja) {
      throw new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`);
    }
    return unitKerja;
  }
}
