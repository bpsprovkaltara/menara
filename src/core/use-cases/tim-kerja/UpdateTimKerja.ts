import {
  ITimKerjaRepository,
  UpdateTimKerjaDTO,
} from "@/core/repositories/ITimKerjaRepository";
import { IJabatanPenugasanRepository } from "@/core/repositories/IJabatanPenugasanRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { JenisSatker } from "@/generated/prisma/client";

export interface UpdateTimKerjaInput {
  id: string;
  nama?: string;
  deskripsi?: string | null;
  berlakuPadaJenisSatker?: JenisSatker[];
  jabatanPenugasanIds?: string[];
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

/**
 * `fungsiTimId` immutable setelah create — kontrak input sengaja tidak
 * memuatnya. Cakupan boleh diubah; keanggotaan satker di luar cakupan baru
 * tidak ditutup otomatis.
 */
export class UpdateTimKerja {
  constructor(
    private readonly repo: ITimKerjaRepository,
    private readonly jabatanRepo: IJabatanPenugasanRepository,
  ) {}

  async execute(input: UpdateTimKerjaInput): Promise<Result<TimKerja, DomainError>> {
    const existing = await this.repo.findById(input.id);
    if (!existing) {
      return err(
        new NotFoundError(`Tim kerja dengan id "${input.id}" tidak ditemukan`),
      );
    }

    if (input.nama !== undefined && !input.nama.trim()) {
      return err(new ValidationError("Nama tim wajib diisi"));
    }

    if (input.berlakuPadaJenisSatker !== undefined) {
      const cakupan = [...new Set(input.berlakuPadaJenisSatker)];
      if (cakupan.length < 1) {
        return err(new ValidationError("Cakupan jenis satker wajib diisi"));
      }
    }

    const tglMulai = input.tglMulai !== undefined ? input.tglMulai : existing.tglMulai;
    const tglSelesai =
      input.tglSelesai !== undefined ? input.tglSelesai : existing.tglSelesai;
    if (tglMulai != null && tglSelesai != null && tglSelesai < tglMulai) {
      return err(
        new ValidationError("Tanggal selesai tidak boleh sebelum tanggal mulai"),
      );
    }

    let slotIds: string[] | undefined;
    if (input.jabatanPenugasanIds !== undefined) {
      slotIds = [...new Set(input.jabatanPenugasanIds)];
      if (slotIds.length < 1) {
        return err(new ValidationError("Jabatan penugasan wajib diisi"));
      }
      for (const id of slotIds) {
        const jabatan = await this.jabatanRepo.findById(id);
        if (!jabatan || jabatan.deletedAt !== null) {
          return err(
            new NotFoundError(`Jabatan penugasan dengan id "${id}" tidak ditemukan`),
          );
        }
      }
      const tetap = new Set(slotIds);
      for (const dicabut of existing.jabatanPenugasanIds) {
        if (tetap.has(dicabut)) continue;
        const aktif = await this.repo.countAnggotaAktifPerSlot(input.id, dicabut);
        if (aktif > 0) {
          return err(
            new ConflictError(
              "Slot jabatan penugasan masih memiliki keanggotaan aktif",
            ),
          );
        }
      }
    }

    const dto: UpdateTimKerjaDTO = {};
    if (input.nama !== undefined) dto.nama = input.nama.trim();
    if (input.deskripsi !== undefined) dto.deskripsi = input.deskripsi;
    if (input.berlakuPadaJenisSatker !== undefined) {
      dto.berlakuPadaJenisSatker = [...new Set(input.berlakuPadaJenisSatker)];
    }
    if (slotIds !== undefined) dto.jabatanPenugasanIds = slotIds;
    if (input.tglMulai !== undefined) dto.tglMulai = input.tglMulai;
    if (input.tglSelesai !== undefined) dto.tglSelesai = input.tglSelesai;

    return ok(await this.repo.update(input.id, dto));
  }
}
