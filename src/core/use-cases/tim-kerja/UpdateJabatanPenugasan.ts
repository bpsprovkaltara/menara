import {
  IJabatanPenugasanRepository,
  UpdateJabatanPenugasanDTO,
} from "@/core/repositories/IJabatanPenugasanRepository";
import { JabatanPenugasan } from "@/core/entities/JabatanPenugasan";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface UpdateJabatanPenugasanInput {
  id: string;
  nama?: string;
  deskripsi?: string | null;
  sortOrder?: number;
}

/**
 * `kode` tidak dapat diubah: kode adalah identitas stabil jabatan penugasan
 * yang dirujuk slot tim; mengubah kode berarti entitas baru, bukan mutasi
 * (kontrak input update tidak menyertakan `kode`).
 */
export class UpdateJabatanPenugasan {
  constructor(private readonly repo: IJabatanPenugasanRepository) {}

  async execute(
    input: UpdateJabatanPenugasanInput,
  ): Promise<Result<JabatanPenugasan, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Jabatan penugasan dengan id "${input.id}" tidak ditemukan`),
      );
    }

    const dto: UpdateJabatanPenugasanDTO = {};
    if (input.nama !== undefined) dto.nama = input.nama;
    if (input.deskripsi !== undefined) dto.deskripsi = input.deskripsi;
    if (input.sortOrder !== undefined) dto.sortOrder = input.sortOrder;

    return ok(await this.repo.update(input.id, dto));
  }
}
