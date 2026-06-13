import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeletePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Pegawai dengan id "${id}" tidak ditemukan`));
    }
    await this.repo.delete(id);
    return ok(undefined);
  }
}
