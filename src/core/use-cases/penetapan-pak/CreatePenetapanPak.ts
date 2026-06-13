import { randomUUID } from "crypto";
import {
  IPenetapanPakRepository,
  CreatePenetapanPakDTO,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface CreatePenetapanPakInput {
  pegawaiId: string;
  golonganId?: string | null;
  tanggalPak: Date;
  nilaiPakLama: number;
  nilaiAkIntegrasi?: number;
  bahanDinilai?: string | null;
}

export class CreatePenetapanPak {
  constructor(private readonly repo: IPenetapanPakRepository) {}

  async execute(input: CreatePenetapanPakInput): Promise<Result<PenetapanPak, DomainError>> {
    const dto: CreatePenetapanPakDTO = {
      id: randomUUID(),
      pegawaiId: input.pegawaiId,
      golonganId: input.golonganId ?? null,
      tanggalPak: input.tanggalPak,
      nilaiPakLama: input.nilaiPakLama,
      nilaiAkIntegrasi: input.nilaiAkIntegrasi ?? 0,
      bahanDinilai: input.bahanDinilai ?? null,
    };

    return ok(await this.repo.create(dto));
  }
}
