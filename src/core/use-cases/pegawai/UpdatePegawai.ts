import { IPegawaiRepository, UpdatePegawaiDTO } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class UpdatePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(
    id: string,
    data: UpdatePegawaiDTO,
    actorId?: string
  ): Promise<Result<Pegawai, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Pegawai dengan id "${id}" tidak ditemukan`));
    }

    if (data.email && data.email !== existing.email) {
      // Email uniqueness is enforced at DB level; let Prisma throw on conflict
    }

    return ok(await this.repo.update(id, data, actorId));
  }
}
