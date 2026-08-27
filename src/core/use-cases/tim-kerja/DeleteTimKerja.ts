import { ITimKerjaRepository } from "@/core/repositories/ITimKerjaRepository";
import { NotFoundError, ConflictError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface DeleteTimKerjaInput {
  id: string;
}

export class DeleteTimKerja {
  constructor(private readonly repo: ITimKerjaRepository) {}

  async execute(input: DeleteTimKerjaInput): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
      );
    }

    const anggota = await this.repo.countAnggotaAktif(input.id);
    if (anggota.total > 0) {
      return err(new ConflictError("Tim masih memiliki anggota aktif"));
    }

    await this.repo.softDelete(input.id);
    return ok(undefined);
  }
}
