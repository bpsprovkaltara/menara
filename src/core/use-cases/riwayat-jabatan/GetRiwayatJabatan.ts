import { IRiwayatJabatanRepository } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";
import { NotFoundError } from "@/core/errors/domain-error";

export class GetRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string): Promise<RiwayatJabatan> {
    const riwayat = await this.repo.findById(id);
    if (!riwayat) {
      throw new NotFoundError(`Riwayat jabatan dengan id "${id}" tidak ditemukan`);
    }
    return riwayat;
  }
}
