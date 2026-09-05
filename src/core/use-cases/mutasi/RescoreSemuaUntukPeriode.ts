import { IMutasiQuery } from "@/core/repositories/IMutasiQuery";
import { IPenilaianMutasiRepository } from "@/core/repositories/IPenilaianMutasiRepository";
import { HitungSkorMutasi } from "./HitungSkorMutasi";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RescoreGagal {
  pegawaiId: string;
  pesan: string;
}

export interface RescoreSemuaMutasiResult {
  periode: string;
  diproses: number;
  gagal: RescoreGagal[];
}

/**
 * Hitung ulang skor MUTASI seluruh pegawai aktif untuk satu periode.
 * Mendelegasikan logika skoring ke `HitungSkorMutasi` agar tetap satu sumber
 * kebenaran. Kegagalan per pegawai dikumpulkan, tidak menghentikan batch.
 */
export class RescoreSemuaMutasiUntukPeriode {
  constructor(
    private readonly query: IMutasiQuery,
    private readonly repo: IPenilaianMutasiRepository
  ) {}

  async execute(periode: string): Promise<Result<RescoreSemuaMutasiResult, DomainError>> {
    const inner = new HitungSkorMutasi(this.query, this.repo);
    const pegawaiIds = await this.query.findPegawaiAktifIds();

    let diproses = 0;
    const gagal: RescoreGagal[] = [];
    for (const pegawaiId of pegawaiIds) {
      const result = await inner.execute({ pegawaiId, periode });
      if (result.ok) {
        diproses += 1;
      } else {
        gagal.push({
          pegawaiId,
          pesan: result.error.message,
        });
      }
    }
    return ok({ periode, diproses, gagal });
  }
}
