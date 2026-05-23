import {
  IPenetapanPakRepository,
  UpdatePenetapanPakDTO,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";

export class UpdatePenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(
    id: string,
    data: UpdatePenetapanPakDTO
  ): Promise<PenetapanPak> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Penetapan PAK dengan id "${id}" tidak ditemukan`);
    }
    return this.repo.update(id, data);
  }
}
