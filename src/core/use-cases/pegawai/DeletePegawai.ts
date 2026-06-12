import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { NotFoundError } from "@/core/errors/domain-error";

export class DeletePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Pegawai dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
