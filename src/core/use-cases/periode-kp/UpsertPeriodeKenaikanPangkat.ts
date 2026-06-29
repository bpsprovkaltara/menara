import type { IPeriodeKenaikanPangkatRepository } from "@/core/repositories/IPeriodeKenaikanPangkatRepository";
import type { PeriodeKenaikanPangkat } from "@/core/entities/PeriodeKenaikanPangkat";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface UpsertPeriodeKenaikanPangkatInput {
  id?: string;
  tahun: number;
  nama: string;
  /** ISO date string, e.g. "2026-04-01" */
  tanggalEfektif: string;
  aktif: boolean;
  catatan?: string | null;
  createdBy?: string | null;
}

export class UpsertPeriodeKenaikanPangkat {
  constructor(private readonly repo: IPeriodeKenaikanPangkatRepository) {}

  async execute(
    input: UpsertPeriodeKenaikanPangkatInput
  ): Promise<Result<PeriodeKenaikanPangkat, DomainError>> {
    // If updating, verify it exists
    if (input.id) {
      const existing = await this.repo.findById(input.id);
      if (!existing) {
        return err(
          new NotFoundError(`Periode kenaikan pangkat "${input.id}" tidak ditemukan`)
        );
      }
    }

    const saved = await this.repo.save({
      id: input.id,
      tahun: input.tahun,
      nama: input.nama,
      tanggalEfektif: new Date(input.tanggalEfektif),
      aktif: input.aktif,
      catatan: input.catatan ?? null,
      createdBy: input.createdBy ?? null,
    });
    return ok(saved);
  }
}
