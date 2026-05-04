import { randomUUID } from "crypto";
import { IRiwayatJabatanRepository, CreateRiwayatJabatanDTO } from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";

export interface CreateRiwayatJabatanInput {
  pegawaiId: string;
  unitKerjaId: string;
  jabatan: string;
  golongan?: string | null;
  tglMulai: Date;
  tglSelesai?: Date | null;
  keterangan?: string | null;
}

export class CreateRiwayatJabatan {
  constructor(private readonly repo: IRiwayatJabatanRepository) {}

  async execute(input: CreateRiwayatJabatanInput): Promise<RiwayatJabatan> {
    const dto: CreateRiwayatJabatanDTO = {
      id: randomUUID(),
      pegawaiId: input.pegawaiId,
      unitKerjaId: input.unitKerjaId,
      jabatan: input.jabatan,
      golongan: input.golongan ?? null,
      tglMulai: input.tglMulai,
      tglSelesai: input.tglSelesai ?? null,
      keterangan: input.keterangan ?? null,
    };

    return this.repo.create(dto);
  }
}
