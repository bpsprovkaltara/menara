import { IPenetapanPakRepository } from "@/core/repositories/IPenetapanPakRepository";

export class DeletePenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Penetapan PAK dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
