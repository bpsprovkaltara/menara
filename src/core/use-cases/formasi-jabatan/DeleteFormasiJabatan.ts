import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";

export class DeleteFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Formasi jabatan dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
