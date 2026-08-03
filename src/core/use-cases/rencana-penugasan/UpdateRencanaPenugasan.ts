import {
  IRencanaPenugasanRepository,
  UpdateRencanaPenugasanDTO,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { validateBentukKolom } from "./validate-bentuk-kolom";

/**
 * `jenis`, `pegawaiId`, dan `formasiJabatanId` tidak bisa diubah lewat update
 * (mengikuti pola `UpdatePenugasanJabatan` yang juga tidak mengizinkan ganti
 * relasi) — untuk pindah jenis/relasi, hapus lalu buat baris baru. Field yang
 * bisa diedit: `tahun`, `tanggalEfektif`, `jumlah`, `catatan`.
 */
export class UpdateRencanaPenugasan {
  constructor(
    private readonly repo: IRencanaPenugasanRepository,
    private readonly currentYear: () => number = () => new Date().getFullYear()
  ) {}

  async execute(
    id: string,
    data: UpdateRencanaPenugasanDTO
  ): Promise<Result<RencanaPenugasan, DomainError>> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      return err(new NotFoundError(`Rencana penugasan dengan id "${id}" tidak ditemukan`));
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

    const tahun = data.tahun ?? existing.tahun;
    if (tahun < this.currentYear()) {
      return err(
        new ValidationError("Tahun rencana tidak boleh sebelum tahun berjalan.")
      );
    }

    return ok(await this.repo.update(id, data));
  }
}
