import {
  IPenilaianMutasiRepository,
  PenilaianMutasiFilter,
} from "@/core/repositories/IPenilaianMutasiRepository";
import { PenilaianMutasi } from "@/core/entities/PenilaianMutasi";

export interface ListPenilaianMutasiResult {
  data: PenilaianMutasi[];
  total: number;
}

export class ListPenilaianMutasi {
  constructor(private readonly repo: IPenilaianMutasiRepository) {}

  async execute(
    filter: PenilaianMutasiFilter = {}
  ): Promise<ListPenilaianMutasiResult> {
    return this.repo.findAll(filter);
  }
}
