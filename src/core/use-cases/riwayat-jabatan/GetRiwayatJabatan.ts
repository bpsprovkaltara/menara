import { IRiwayatJabatanRepository } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";

export class GetRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string): Promise<RiwayatJabatan> {
    const riwayat = await this.repo.findById(id);
    if (!riwayat) {
      throw new Error(`Riwayat jabatan dengan id "${id}" tidak ditemukan`);
    }
    return riwayat;
  }
}
