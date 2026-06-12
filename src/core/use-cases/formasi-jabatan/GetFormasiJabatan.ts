import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { NotFoundError } from "@/core/errors/domain-error";

export class GetFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(id: string): Promise<FormasiJabatan> {
    const formasi = await this.repo.findById(id);
    if (!formasi) {
      throw new NotFoundError(`Formasi jabatan dengan id "${id}" tidak ditemukan`);
    }
    return formasi;
  }
}
