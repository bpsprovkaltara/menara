import {
  IPenugasanJabatanRepository,
  UpdatePenugasanJabatanDTO,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdatePenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(
    id: string,
    data: UpdatePenugasanJabatanDTO
  ): Promise<Result<PenugasanJabatan, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Penugasan jabatan dengan id "${id}" tidak ditemukan`));
    }
    return ok(await this.repo.update(id, data));
  }
}
