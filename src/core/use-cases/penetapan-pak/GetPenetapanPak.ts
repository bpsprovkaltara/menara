import { IPenetapanPakRepository } from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class GetPenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(id: string): Promise<Result<PenetapanPak, DomainError>> {
    const penetapan = await this.repo.findById(id);
    if (!penetapan) {
      return err(new NotFoundError(`Penetapan PAK dengan id "${id}" tidak ditemukan`));
    }
    return ok(penetapan);
  }
}
