import { IFungsiTimRepository } from "@/core/repositories/IFungsiTimRepository";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface DeleteFungsiTimInput {
  id: string;
}

export class DeleteFungsiTim {
  constructor(private readonly repo: IFungsiTimRepository) {}

  async execute(input: DeleteFungsiTimInput): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(new NotFoundError(`Fungsi tim dengan id "${input.id}" tidak ditemukan`));
    }

    const timAktif = await this.repo.countTimAktif(input.id);
    if (timAktif > 0) {
      return err(new ConflictError("Fungsi tim masih dipakai tim aktif"));
    }

    await this.repo.softDelete(input.id);
    return ok(undefined);
  }
}
