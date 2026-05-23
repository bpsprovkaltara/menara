import { IPenugasanJabatanRepository } from "@/core/repositories/IPenugasanJabatanRepository";

export class DeletePenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Penugasan jabatan dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
