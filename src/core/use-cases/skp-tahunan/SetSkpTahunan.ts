import { ISkpTahunanRepository } from "@/core/repositories/ISkpTahunanRepository";
import { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { SkpTahunan } from "@/core/entities/SkpTahunan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface SetSkpTahunanInput {
  pegawaiId: string;
  tahun: number;
  predikatSkpId: string;
}

/**
 * Menetapkan predikat SKP satu pegawai untuk satu tahun. Bersifat upsert:
 * memanggil ulang untuk `(pegawai, tahun)` yang sama mengganti predikatnya.
 */
export class SetSkpTahunan {
  constructor(
    private readonly repo: ISkpTahunanRepository,
    private readonly pegawaiRepo: IPegawaiRepository
  ) {}

  async execute(input: SetSkpTahunanInput): Promise<Result<SkpTahunan, DomainError>> {
    const pegawai = await this.pegawaiRepo.findById(input.pegawaiId);
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
      ));
    }

    return ok(await this.repo.upsert({
      pegawaiId: input.pegawaiId,
      tahun: input.tahun,
      predikatSkpId: input.predikatSkpId,
    }));
  }
}
