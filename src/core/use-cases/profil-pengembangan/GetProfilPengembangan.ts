import { IProfilPengembanganRepository } from "@/core/repositories/IProfilPengembanganRepository";
import { ProfilPengembangan } from "@/core/entities/ProfilPengembangan";

export class GetProfilPengembangan {
  constructor(private readonly repo: IProfilPengembanganRepository) {}

  /** Mengembalikan `null` bila pegawai belum punya profil pengembangan. */
  async execute(pegawaiId: string): Promise<ProfilPengembangan | null> {
    return this.repo.findByPegawaiId(pegawaiId);
  }
}
