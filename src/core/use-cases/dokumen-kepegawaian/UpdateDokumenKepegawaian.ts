import { IDokumenKepegawaianRepository, UpdateDokumenKepegawaianDTO } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";

export class UpdateDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string, data: UpdateDokumenKepegawaianDTO): Promise<DokumenKepegawaian> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`);
    }
    return this.repo.update(id, data);
  }
}
