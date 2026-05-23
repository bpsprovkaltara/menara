import {
  IPenilaianTugasBelajarRepository,
  PenilaianTugasBelajarFilter,
} from "@/core/repositories/IPenilaianTugasBelajarRepository";
import { PenilaianTugasBelajar } from "@/core/entities/PenilaianTugasBelajar";

export interface ListPenilaianTugasBelajarResult {
  data: PenilaianTugasBelajar[];
  total: number;
}

export class ListPenilaianTugasBelajar {
  constructor(private readonly repo: IPenilaianTugasBelajarRepository) {}

  async execute(
    filter: PenilaianTugasBelajarFilter = {}
  ): Promise<ListPenilaianTugasBelajarResult> {
    return this.repo.findAll(filter);
  }
}
