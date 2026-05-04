import { IUnitKerjaRepository, UnitKerjaFilter } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";

export interface ListUnitKerjaResult {
  data: UnitKerja[];
  total: number;
}

export class ListUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(filter: UnitKerjaFilter = {}): Promise<ListUnitKerjaResult> {
    return this.repo.findAll(filter);
  }
}
