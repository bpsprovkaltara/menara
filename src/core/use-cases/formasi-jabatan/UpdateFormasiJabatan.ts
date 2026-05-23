import {
  IFormasiJabatanRepository,
  UpdateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";

export class UpdateFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(
    id: string,
    data: UpdateFormasiJabatanDTO
  ): Promise<FormasiJabatan> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Formasi jabatan dengan id "${id}" tidak ditemukan`);
    }
    return this.repo.update(id, data);
  }
}
