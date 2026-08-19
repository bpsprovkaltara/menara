import {
  IRencanaPenugasanRepository,
  UpdateRencanaPenugasanDTO,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { validateBentukKolom } from "./validate-bentuk-kolom";
import { periodeTerkunciError } from "./guard-periode-terbuka";

/**
 * `jenis`, `pegawaiId`, `formasiJabatanId`, dan `periodeId` tidak bisa diubah
 * lewat update (mengikuti pola `UpdatePenugasanJabatan` yang juga tidak
 * mengizinkan ganti relasi) — untuk pindah jenis/relasi/periode, hapus lalu
 * buat baris baru. `tahun` mengikuti periode, tidak lagi diedit lewat form
 * sejak rencana selalu dibuat di dalam konteks periode. Field yang bisa
 * diedit: `tanggalEfektif`, `jumlah`, `catatan`.
 */
export class UpdateRencanaPenugasan {
  constructor(
    private readonly repo: IRencanaPenugasanRepository,
    private readonly periodeRepo: IPeriodePerencanaanRepository
  ) {}

  async execute(
    id: string,
    data: UpdateRencanaPenugasanDTO
  ): Promise<Result<RencanaPenugasan, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Rencana penugasan dengan id "${id}" tidak ditemukan`));
    }

    if (existing.periodeId) {
      const periode = await this.periodeRepo.findById(existing.periodeId);
      const lockedError = periodeTerkunciError(periode);
      if (lockedError) return err(lockedError);
    }

    if (data.jumlah !== undefined) {
      const bentukError = validateBentukKolom({
        jenis: existing.jenis,
        pegawaiId: existing.pegawaiId,
        formasiJabatanId: existing.formasiJabatanId,
        jumlah: data.jumlah,
      });
      if (bentukError) {
        return err(new ValidationError(bentukError));
      }
    }

    return ok(await this.repo.update(id, data));
  }
}
