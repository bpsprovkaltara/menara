import { randomUUID } from "crypto";
import {
  IFormasiJabatanRepository,
  CreateFormasiJabatanDTO,
} from "@/core/repositories/IFormasiJabatanRepository";
import { FormasiJabatan } from "@/core/entities/FormasiJabatan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/**
 * Kursi dibuat dengan MENUNJUK jabatan di katalog, bukan dengan mengetik ulang
 * namanya. Nama, jenis, dan jenjang ikut dari katalog itu.
 */
export interface CreateFormasiJabatanInput {
  satkerId: string;
  jabatanId: string;
}

export class CreateFormasiJabatan {
  constructor(private readonly repo: IFormasiJabatanRepository) {}

  async execute(input: CreateFormasiJabatanInput): Promise<Result<FormasiJabatan, DomainError>> {
    const dto: CreateFormasiJabatanDTO = {
      id: randomUUID(),
      satkerId: input.satkerId,
      jabatanId: input.jabatanId,
    };

    return ok(await this.repo.create(dto));
  }
}
