import { randomUUID } from "crypto";
import {
  IFormasiJabatanRepository,
  CreateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { JenisJabatan } from "@/generated/prisma/client";

export interface CreateFormasiJabatanInput {
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId?: string | null;
}

export class CreateFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(input: CreateFormasiJabatanInput): Promise<FormasiJabatan> {
    const dto: CreateFormasiJabatanDTO = {
      id: randomUUID(),
      satkerId: input.satkerId,
      namaJabatan: input.namaJabatan,
      jenisJabatan: input.jenisJabatan,
      jenjangJabatanId: input.jenjangJabatanId ?? null,
    };

    return this.repo.create(dto);
  }
}
