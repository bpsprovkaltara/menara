import { IPenetapanPakRepository } from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import { NotFoundError } from "@/core/errors/domain-error";

export class GetPenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(id: string): Promise<PenetapanPak> {
    const penetapan = await this.repo.findById(id);
    if (!penetapan) {
      throw new NotFoundError(`Penetapan PAK dengan id "${id}" tidak ditemukan`);
    }
    return penetapan;
  }
}
