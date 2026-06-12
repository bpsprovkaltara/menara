import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { NotFoundError } from "@/core/errors/domain-error";

export class DeleteUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
