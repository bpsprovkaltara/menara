import { IRiwayatJabatanRepository } from "@/core/repositories/IRiwayatJabatanRepository";
import { NotFoundError } from "@/core/errors/domain-error";

export class DeleteRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Riwayat jabatan dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
