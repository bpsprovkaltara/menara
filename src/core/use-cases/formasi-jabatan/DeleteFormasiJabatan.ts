import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { NotFoundError } from "@/core/errors/domain-error";

export class DeleteFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Formasi jabatan dengan id "${id}" tidak ditemukan`);
    }
    await this.repo.delete(id);
  }
}
