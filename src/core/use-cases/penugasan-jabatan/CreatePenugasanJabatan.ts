import { randomUUID } from "crypto";
import {
  IPenugasanJabatanRepository,
  CreatePenugasanJabatanDTO,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";
import { StatusPegawai, StatusPengisian } from "@/generated/prisma/client";
import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";

export interface CreatePenugasanJabatanInput {
  formasiJabatanId: string;
  pegawaiId: string;
  statusPengisian: StatusPengisian;
  tglMulai?: Date | null;
  tglSelesai?: Date | null;
}

export class CreatePenugasanJabatan {
  constructor(private readonly repo: IPenugasanJabatanRepository) {}

  async execute(
    input: CreatePenugasanJabatanInput
  ): Promise<PenugasanJabatan> {
    const [formasi, pegawai] = await Promise.all([
      this.repo.findFormasiSummary(input.formasiJabatanId),
      this.repo.findPegawaiSummary(input.pegawaiId),
    ]);

    if (!formasi || formasi.deletedAt !== null) {
      throw new NotFoundError("Formasi jabatan tidak ditemukan.");
    }
    if (!pegawai || pegawai.deletedAt !== null) {
      throw new NotFoundError("Pegawai tidak ditemukan atau sudah dihapus.");
    }
    if (pegawai.status !== StatusPegawai.AKTIF) {
      throw new ValidationError("Pegawai harus berstatus aktif untuk ditugaskan.");
    }
    if (pegawai.unitKerjaId !== formasi.satkerId) {
      throw new ValidationError("Satuan kerja pegawai tidak sama dengan satuan kerja formasi.");
    }
    if (
      input.tglMulai &&
      input.tglSelesai &&
      input.tglSelesai < input.tglMulai
    ) {
      throw new ValidationError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    }
    if (input.tglSelesai == null) {
      const activeCount = await this.repo.countAktifByPegawai(input.pegawaiId);
      if (activeCount > 0) {
        throw new ConflictError("Pegawai sudah memiliki penugasan aktif.");
      }
    }

    const dto: CreatePenugasanJabatanDTO = {
      id: randomUUID(),
      formasiJabatanId: input.formasiJabatanId,
      pegawaiId: input.pegawaiId,
      statusPengisian: input.statusPengisian,
      tglMulai: input.tglMulai ?? null,
      tglSelesai: input.tglSelesai ?? null,
    };

    return this.repo.create(dto);
  }
}
