import { IProfilPengembanganRepository } from "@/core/repositories/IProfilPengembanganRepository";
import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { ProfilPengembangan } from "@/core/entities/ProfilPengembangan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface SetProfilPengembanganInput {
  pegawaiId: string;
  statusPasangan?: string | null;
  statusOrangTua?: string | null;
  pengalamanKetuaTim?: boolean;
  pengelolaAnggaran?: boolean;
  agenPerubahan?: string | null;
  statusIst?: string | null;
  statusTbIb?: string | null;
}

/**
 * Menetapkan (upsert) profil pengembangan satu pegawai — data masukan untuk
 * skoring Mutasi & Tugas Belajar.
 */
export class SetProfilPengembangan {
  constructor(
    private readonly repo: IProfilPengembanganRepository,
    private readonly pegawaiRepo: IPegawaiRepository
  ) {}

  async execute(
    input: SetProfilPengembanganInput
  ): Promise<Result<ProfilPengembangan, DomainError>> {
    const pegawai = await this.pegawaiRepo.findById(input.pegawaiId);
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
      ));
    }

    return ok(await this.repo.upsert({
      pegawaiId: input.pegawaiId,
      statusPasangan: input.statusPasangan ?? null,
      statusOrangTua: input.statusOrangTua ?? null,
      pengalamanKetuaTim: input.pengalamanKetuaTim ?? false,
      pengelolaAnggaran: input.pengelolaAnggaran ?? false,
      agenPerubahan: input.agenPerubahan ?? null,
      statusIst: input.statusIst ?? null,
      statusTbIb: input.statusTbIb ?? null,
    }));
  }
}
