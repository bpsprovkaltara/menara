import { IRiwayatJabatanRepository } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class GetRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string): Promise<Result<RiwayatJabatan, DomainError>> {
    const riwayat = await this.repo.findById(id);
    if (!riwayat) {
      return err(new NotFoundError(`Riwayat jabatan dengan id "${id}" tidak ditemukan`));
    }
    return ok(riwayat);
  }
}
