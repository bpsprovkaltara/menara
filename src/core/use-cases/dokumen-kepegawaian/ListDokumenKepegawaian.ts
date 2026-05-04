import { IDokumenKepegawaianRepository, DokumenKepegawaianFilter } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";

export interface ListDokumenKepegawaianResult {
  data: DokumenKepegawaian[];
  total: number;
}

export class ListDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(filter: DokumenKepegawaianFilter = {}): Promise<ListDokumenKepegawaianResult> {
    return this.repo.findAll(filter);
  }
}
