import { IDokumenKepegawaianRepository } from "@/core/repositories/IDokumenKepegawaianRepository";

export class DeleteDokumenKepegawaian {
  constructor(private readonly repo: IDokumenKepegawaianRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Dokumen kepegawaian dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
