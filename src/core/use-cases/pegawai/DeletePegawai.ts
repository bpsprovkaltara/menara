import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";

export class DeletePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Pegawai dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
