import { randomUUID } from "crypto";
import {
  IRencanaPenugasanRepository,
  CreateRencanaPenugasanDTO,
} from "@/core/repositories/IRencanaPenugasanRepository";
import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
import { RencanaPenugasan } from "@/core/entities/RencanaPenugasan";
import { JenisRencana, StatusPegawai } from "@/generated/prisma/client";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { validateBentukKolom } from "./validate-bentuk-kolom";

export interface CreateRencanaPenugasanInput {
  periodeId: string;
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
    private readonly periodeRepo: IPeriodePerencanaanRepository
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

    const periode = await this.periodeRepo.findById(input.periodeId);
    if (!periode) {
      return err(new NotFoundError(`Periode dengan id "${input.periodeId}" tidak ditemukan`));
    }
    // Sekaligus menegakkan "periode belum final" DAN "periode yang sedang
    // terbuka" — findActive() by definition periode paling awal yang belum
    // final, jadi periode berikutnya (sudah ada di DB tapi masih terkunci)
    // akan gagal cek ini sampai periode ini difinalisasi.
    const active = await this.periodeRepo.findActive();
    if (active?.id !== periode.id) {
      return err(
        new ConflictError(
          "Rencana hanya bisa dibuat di periode aktif — periode sebelumnya belum difinalisasi atau periode ini sudah difinalisasi."
        )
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
      tahun: periode.tahun,
      jenis: input.jenis,
      pegawaiId,
      formasiJabatanId,
      periodeId: periode.id,
      tanggalEfektif: input.tanggalEfektif ?? null,
      jumlah,
      catatan: input.catatan ?? null,
      createdById: input.createdById ?? null,
    };

    return ok(await this.repo.create(dto));
  }
}
