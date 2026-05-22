import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";

export class GetFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(id: string): Promise<FormasiJabatan> {
    const formasi = await this.repo.findById(id);
    if (!formasi) {
      throw new Error(`Formasi jabatan dengan id "${id}" tidak ditemukan`);
    }
    return formasi;
  }
}
