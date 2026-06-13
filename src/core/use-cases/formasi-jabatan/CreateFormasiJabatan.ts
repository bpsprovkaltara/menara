import { randomUUID } from "crypto";
import {
  IFormasiJabatanRepository,
  CreateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import { JenisJabatan } from "@/generated/prisma/client";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface CreateFormasiJabatanInput {
  satkerId: string;
  namaJabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId?: string | null;
}

export class CreateFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(input: CreateFormasiJabatanInput): Promise<Result<FormasiJabatan, DomainError>> {
    const dto: CreateFormasiJabatanDTO = {
      id: randomUUID(),
      satkerId: input.satkerId,
      namaJabatan: input.namaJabatan,
      jenisJabatan: input.jenisJabatan,
      jenjangJabatanId: input.jenjangJabatanId ?? null,
    };

    return ok(await this.repo.create(dto));
  }
}
