import { randomUUID } from "crypto";
import {
  IRencanaPenugasanRepository,
  CreateRencanaPenugasanDTO,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import { JenisRencana, StatusPegawai } from "@/generated/prisma/client";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { validateBentukKolom } from "./validate-bentuk-kolom";

export interface CreateRencanaPenugasanInput {
  tahun: number;
  jenis: JenisRencana;
  pegawaiId?: string | null;
  formasiJabatanId?: string | null;
  tanggalEfektif?: Date | null;
  jumlah?: number;
  catatan?: string | null;
  createdById?: string | null;
}

/**
 * Rencana penugasan hidup di tabel terpisah dari `PenugasanJabatan` — bukan
 * penugasan bertanggal masa depan. Tidak ada aturan satker-sama di sini
 * (berbeda dari `CreatePenugasanJabatan`): `formasi.satkerId !==
 * pegawai.unitKerjaId` adalah definisi mutasi, bukan error.
 */
export class CreateRencanaPenugasan {
  constructor(
    private readonly repo: IRencanaPenugasanRepository,
    private readonly currentYear: () => number = () => new Date().getFullYear()
  ) {}

  async execute(
    input: CreateRencanaPenugasanInput
  ): Promise<Result<RencanaPenugasan, DomainError>> {
    const pegawaiId = input.pegawaiId ?? null;
    const formasiJabatanId = input.formasiJabatanId ?? null;
    const jumlah = input.jumlah ?? 1;

    const bentukError = validateBentukKolom({
      jenis: input.jenis,
      pegawaiId,
      formasiJabatanId,
      jumlah,
    });
    if (bentukError) {
      return err(new ValidationError(bentukError));
    }

    if (jumlah < 1) {
      return err(new ValidationError("Jumlah harus >= 1."));
    }

    if (input.tahun < this.currentYear()) {
      return err(
        new ValidationError("Tahun rencana tidak boleh sebelum tahun berjalan.")
      );
    }

    if (formasiJabatanId) {
      const formasi = await this.repo.findFormasiSummary(formasiJabatanId);
      if (!formasi || formasi.deletedAt !== null) {
        return err(new NotFoundError("Formasi jabatan tidak ditemukan."));
      }
    }

    if (pegawaiId) {
      const pegawai = await this.repo.findPegawaiSummary(pegawaiId);
      if (!pegawai || pegawai.deletedAt !== null) {
        return err(new NotFoundError("Pegawai tidak ditemukan atau sudah dihapus."));
      }
      if (pegawai.status !== StatusPegawai.AKTIF) {
        return err(new ValidationError("Pegawai harus berstatus aktif."));
      }
    }

    const dto: CreateRencanaPenugasanDTO = {
      id: randomUUID(),
      tahun: input.tahun,
      jenis: input.jenis,
      pegawaiId,
      formasiJabatanId,
      tanggalEfektif: input.tanggalEfektif ?? null,
      jumlah,
      catatan: input.catatan ?? null,
      createdById: input.createdById ?? null,
    };

    return ok(await this.repo.create(dto));
  }
}
