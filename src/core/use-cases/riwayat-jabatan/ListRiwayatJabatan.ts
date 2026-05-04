import { IRiwayatJabatanRepository, RiwayatJabatanFilter } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";

export interface ListRiwayatJabatanResult {
  data: RiwayatJabatan[];
  total: number;
}

export class ListRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(filter: RiwayatJabatanFilter = {}): Promise<ListRiwayatJabatanResult> {
    return this.repo.findAll(filter);
  }
}
