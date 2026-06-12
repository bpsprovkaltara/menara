import { IPenetapanPakRepository } from "@/core/repositories/IPenetapanPakRepository";
import { NotFoundError } from "@/core/errors/domain-error";

export class DeletePenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Penetapan PAK dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
