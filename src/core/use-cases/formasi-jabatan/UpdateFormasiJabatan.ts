import {
  IFormasiJabatanRepository,
  UpdateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdateFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(
    id: string,
    data: UpdateFormasiJabatanDTO
  ): Promise<Result<FormasiJabatan, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Formasi jabatan dengan id "${id}" tidak ditemukan`));
    }
    return ok(await this.repo.update(id, data));
  }
}
