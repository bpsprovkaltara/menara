import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";

export class GetUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string): Promise<UnitKerja> {
    const unitKerja = await this.repo.findById(id);
    if (!unitKerja) {
      throw new Error(`Unit kerja dengan id "${id}" tidak ditemukan`);
    }
    return unitKerja;
  }
}
