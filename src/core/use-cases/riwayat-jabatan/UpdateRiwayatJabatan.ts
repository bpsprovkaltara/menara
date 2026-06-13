import { IRiwayatJabatanRepository, UpdateRiwayatJabatanDTO } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdateRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string, data: UpdateRiwayatJabatanDTO): Promise<Result<RiwayatJabatan, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Riwayat jabatan dengan id "${id}" tidak ditemukan`));
    }
    return ok(await this.repo.update(id, data));
  }
}
