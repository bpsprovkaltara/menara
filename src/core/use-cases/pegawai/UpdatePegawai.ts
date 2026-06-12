import { IPegawaiRepository, UpdatePegawaiDTO } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { NotFoundError } from "@/core/errors/domain-error";

export class UpdatePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(id: string, data: UpdatePegawaiDTO): Promise<Pegawai> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Pegawai dengan id "${id}" tidak ditemukan`);
    }

    if (data.email && data.email !== existing.email) {
      // Email uniqueness is enforced at DB level; let Prisma throw on conflict
    }

    return this.repo.update(id, data);
  }
}
