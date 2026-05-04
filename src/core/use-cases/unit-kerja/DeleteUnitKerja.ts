import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";

export class DeleteUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Unit kerja dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
