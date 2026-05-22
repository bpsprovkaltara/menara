import {
  IFormasiJabatanRepository,
  FormasiJabatanFilter,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";

export interface ListFormasiJabatanResult {
  data: FormasiJabatan[];
  total: number;
}

export class ListFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(
    filter: FormasiJabatanFilter = {}
  ): Promise<ListFormasiJabatanResult> {
    return this.repo.findAll(filter);
  }
}
