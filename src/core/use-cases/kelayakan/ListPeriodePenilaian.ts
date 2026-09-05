import type { IKelayakanQuery } from "@/core/repositories/IKelayakanQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/**
 * Periode yang punya penilaian kelayakan (mutasi/tugas belajar) di unit
 * kerja tertentu — untuk filter periode halaman kandidat pimpinan.
 */
export class ListPeriodePenilaian {
  constructor(private readonly query: IKelayakanQuery) {}

  async execute(
    unitKerjaIds?: string[]
  ): Promise<Result<string[], DomainError>> {
    return ok(await this.query.listPeriodePenilaian(unitKerjaIds));
  }
}
