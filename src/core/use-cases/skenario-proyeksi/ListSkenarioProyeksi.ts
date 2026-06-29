import { ISkenarioProyeksiRepository } from "@/core/repositories/ISkenarioProyeksiRepository";
import { SkenarioProyeksi } from "@/core/entities/SkenarioProyeksi";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class ListSkenarioProyeksi {
  constructor(private readonly repo: ISkenarioProyeksiRepository) {}

  async execute(
    pegawaiId: string
  ): Promise<Result<SkenarioProyeksi[], DomainError>> {
    return ok(await this.repo.findByPegawai(pegawaiId));
  }
}
