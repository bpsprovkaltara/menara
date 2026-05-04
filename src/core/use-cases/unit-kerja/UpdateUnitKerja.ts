import { IUnitKerjaRepository, UpdateUnitKerjaDTO } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";

export class UpdateUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string, data: UpdateUnitKerjaDTO): Promise<UnitKerja> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Unit kerja dengan id "${id}" tidak ditemukan`);
    }

    if (data.code && data.code !== existing.code) {
      const duplicate = await this.repo.findByCode(data.code);
      if (duplicate) {
        throw new Error(`Unit kerja dengan kode "${data.code}" sudah ada`);
      }
    }

    return this.repo.update(id, data);
  }
}
