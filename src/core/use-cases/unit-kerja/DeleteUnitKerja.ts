import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class DeleteUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string): Promise<Result<void, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`));
    }

    const dependents = await this.repo.findActiveDependents(id);
    if (dependents.hasChildUnit || dependents.hasPegawai) {
      const blockers: string[] = [];
      if (dependents.hasChildUnit) blockers.push("unit kerja anak");
      if (dependents.hasPegawai) blockers.push("pegawai");
      return err(
        new ConflictError(
          `Unit kerja tidak bisa dihapus — masih memiliki ${blockers.join(" dan ")} yang aktif.`
        )
      );
    }

    await this.repo.delete(id);
    return ok(undefined);
  }
}
