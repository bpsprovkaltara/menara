import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export class GetPegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(id: string): Promise<Result<Pegawai, DomainError>> {
    const pegawai = await this.repo.findById(id);
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan id "${id}" tidak ditemukan`));
    }
    return ok(pegawai);
  }

  async executeByNip(nip: string): Promise<Result<Pegawai, DomainError>> {
    const pegawai = await this.repo.findByNip(nip);
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan NIP "${nip}" tidak ditemukan`));
    }
    return ok(pegawai);
  }
}
