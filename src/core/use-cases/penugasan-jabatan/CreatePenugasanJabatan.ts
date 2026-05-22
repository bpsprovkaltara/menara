import { randomUUID } from "crypto";
import {
  IPenugasanJabatanRepository,
  CreatePenugasanJabatanDTO,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";
import { StatusPengisian } from "@/generated/prisma/client";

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
