import { IDokumenKepegawaianRepository } from "@/core/repositories/IDokumenKepegawaianRepository";
import { DokumenKepegawaian } from "@/core/entities/DokumenKepegawaian";
import { NotFoundError } from "@/core/errors/domain-error";

export class GetDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string): Promise<DokumenKepegawaian> {
    const dokumen = await this.repo.findById(id);
    if (!dokumen) {
      throw new NotFoundError(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`);
    }
    return dokumen;
  }
}
