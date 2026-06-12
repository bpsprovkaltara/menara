import {
  IPenugasanJabatanRepository,
  UpdatePenugasanJabatanDTO,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";
import { NotFoundError } from "@/core/errors/domain-error";

export class UpdatePenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(
    id: string,
    data: UpdatePenugasanJabatanDTO
  ): Promise<PenugasanJabatan> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Penugasan jabatan dengan id "${id}" tidak ditemukan`);
    }
    return this.repo.update(id, data);
  }
}
