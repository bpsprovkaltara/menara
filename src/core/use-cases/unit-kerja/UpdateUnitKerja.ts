import { IUnitKerjaRepository, UpdateUnitKerjaDTO } from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdateUnitKerja {
  constructor(private readonly repo: IUnitKerjaRepository) {}

  async execute(id: string, data: UpdateUnitKerjaDTO): Promise<Result<UnitKerja, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`));
    }

    if (data.code && data.code !== existing.code) {
      const duplicate = await this.repo.findByCode(data.code);
      if (duplicate) {
        return err(new ConflictError(`Unit kerja dengan kode "${data.code}" sudah ada`));
      }
    }

    return ok(await this.repo.update(id, data));
  }
}
