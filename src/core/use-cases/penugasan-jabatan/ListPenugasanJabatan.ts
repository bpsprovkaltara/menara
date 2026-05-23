import {
  IPenugasanJabatanRepository,
  PenugasanJabatanFilter,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";

export interface ListPenugasanJabatanResult {
  data: PenugasanJabatan[];
  total: number;
}

export class ListPenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(
    filter: PenugasanJabatanFilter = {}
  ): Promise<ListPenugasanJabatanResult> {
    return this.repo.findAll(filter);
  }
}
