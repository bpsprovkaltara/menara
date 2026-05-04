import { IRiwayatJabatanRepository, UpdateRiwayatJabatanDTO } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";

export class UpdateRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(id: string, data: UpdateRiwayatJabatanDTO): Promise<RiwayatJabatan> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new Error(`Riwayat jabatan dengan id "${id}" tidak ditemukan`);
    }
    return this.repo.update(id, data);
  }
}
