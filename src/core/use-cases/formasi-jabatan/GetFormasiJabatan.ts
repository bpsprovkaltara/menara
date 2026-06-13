import { IFormasiJabatanRepository } from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class GetFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(id: string): Promise<Result<FormasiJabatan, DomainError>> {
    const formasi = await this.repo.findById(id);
    if (!formasi) {
      return err(new NotFoundError(`Formasi jabatan dengan id "${id}" tidak ditemukan`));
    }
    return ok(formasi);
  }
}
