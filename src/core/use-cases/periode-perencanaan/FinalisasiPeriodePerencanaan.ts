import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { EnsurePeriodePerencanaanAktifDanBerikutnya } from "./EnsurePeriodePerencanaanAktifDanBerikutnya";

export interface FinalisasiPeriodePerencanaanInput {
  periodeId: string;
  olehId: string;
}

/**
 * Finalisasi BUKAN realisasi — hanya mengunci rencana periode ini sebagai
 * baseline untuk periode berikutnya (edit/hapus rencana di periode ini
 * ditolak sesudahnya, lihat guard di Update/DeleteRencanaPenugasan). Data
 * pegawai nyata (PenugasanJabatan) sama sekali tidak disentuh di sini —
 * realisasi tetap aksi terpisah, per-baris, kapan saja.
 */
export class FinalisasiPeriodePerencanaan {
  constructor(
    private readonly repo: IPeriodePerencanaanRepository,
    private readonly ensureUseCase: EnsurePeriodePerencanaanAktifDanBerikutnya,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(
    input: FinalisasiPeriodePerencanaanInput
  ): Promise<Result<PeriodePerencanaan, DomainError>> {
    const periode = await this.repo.findById(input.periodeId);
    if (!periode) {
      return err(
        new NotFoundError(`Periode dengan id "${input.periodeId}" tidak ditemukan`)
      );
    }

    if (periode.finalisasiPada !== null) {
      return err(new ConflictError("Periode ini sudah difinalisasi."));
    }

    const active = await this.repo.findActive();
    if (active?.id !== periode.id) {
      return err(
        new ConflictError(
          "Hanya periode aktif (paling awal yang belum final) yang bisa difinalisasi."
        )
      );
    }

    const finalized = await this.repo.finalisasi(periode.id, input.olehId, this.clock());

    // Jaga invariant "aktif + 1 periode berikutnya selalu ada" langsung
    // setelah rollover, supaya halaman periode berikutnya bisa diakses tanpa
    // request tambahan.
    await this.ensureUseCase.execute();

    return ok(finalized);
  }
}
