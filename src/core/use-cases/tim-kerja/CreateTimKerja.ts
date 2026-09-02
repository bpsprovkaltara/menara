import { ITimKerjaRepository } from "@/core/repositories/ITimKerjaRepository";
import { IFungsiTimRepository } from "@/core/repositories/IFungsiTimRepository";
import { IJabatanPenugasanRepository } from "@/core/repositories/IJabatanPenugasanRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { JenisSatker } from "@/generated/prisma/client";

export interface CreateTimKerjaInput {
  nama: string;
  fungsiTimId?: string | null;
  berlakuPadaJenisSatker: JenisSatker[];
  jabatanPenugasanIds: string[];
  deskripsi?: string | null;
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export class CreateTimKerja {
  constructor(
    private readonly timRepo: ITimKerjaRepository,
    private readonly fungsiRepo: IFungsiTimRepository,
    private readonly jabatanRepo: IJabatanPenugasanRepository,
  ) {}

  async execute(input: CreateTimKerjaInput): Promise<Result<TimKerja, DomainError>> {
    const nama = input.nama?.trim() ?? "";
    if (!nama) {
      return err(new ValidationError("Nama tim wajib diisi"));
    }

    const cakupan = [...new Set(input.berlakuPadaJenisSatker ?? [])];
    if (cakupan.length < 1) {
      return err(new ValidationError("Cakupan jenis satker wajib diisi"));
    }

    const slotIds = [...new Set(input.jabatanPenugasanIds ?? [])];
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

    if (input.fungsiTimId) {
      const fungsi = await this.fungsiRepo.findById(input.fungsiTimId);
      if (!fungsi || fungsi.deletedAt !== null) {
        return err(
          new NotFoundError(
            `Fungsi tim dengan id "${input.fungsiTimId}" tidak ditemukan`,
          ),
        );
      }
    }

    if (
      input.tglMulai != null &&
      input.tglSelesai != null &&
      input.tglSelesai < input.tglMulai
    ) {
      return err(
        new ValidationError("Tanggal selesai tidak boleh sebelum tanggal mulai"),
      );
    }

    return ok(
      await this.timRepo.create({
        fungsiTimId: input.fungsiTimId ?? null,
        nama,
        deskripsi: input.deskripsi ?? null,
        berlakuPadaJenisSatker: cakupan,
        jabatanPenugasanIds: slotIds,
        tglMulai: input.tglMulai ?? null,
        tglSelesai: input.tglSelesai ?? null,
      }),
    );
  }
}
