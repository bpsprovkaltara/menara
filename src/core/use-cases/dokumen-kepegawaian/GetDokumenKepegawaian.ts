import { IDokumenKepegawaianRepository } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";

export class GetDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string): Promise<DokumenKepegawaian> {
    const dokumen = await this.repo.findById(id);
    if (!dokumen) {
      throw new Error(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`);
    }
    return dokumen;
  }
}
