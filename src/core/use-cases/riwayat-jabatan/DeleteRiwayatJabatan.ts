import { IRiwayatJabatanRepository } from "@/core/repositories/IRiwayatJabatanRepository";

export class DeleteRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Riwayat jabatan dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
