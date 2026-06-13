import { IProfilPengembanganRepository } from "@/core/repositories/IProfilPengembanganRepository";
import { ProfilPengembangan } from "@/core/entities/ProfilPengembangan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export class GetProfilPengembangan {
  constructor(private readonly repo: IProfilPengembanganRepository) {}

  /** Mengembalikan `null` bila pegawai belum punya profil pengembangan. */
  async execute(pegawaiId: string): Promise<Result<ProfilPengembangan | null, DomainError>> {
    return ok(await this.repo.findByPegawaiId(pegawaiId));
  }
}
