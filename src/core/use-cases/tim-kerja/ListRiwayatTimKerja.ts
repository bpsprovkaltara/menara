import type {
  IKeanggotaanTimRepository,
  RiwayatTimRow,
} from "@/core/repositories/IKeanggotaanTimRepository";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListRiwayatTimKerjaResult {
  rows: RiwayatTimRow[];
}

/** Seluruh riwayat keanggotaan satu tim (termasuk tertutup), urut tglMulai desc. */
export class ListRiwayatTimKerja {
  constructor(private readonly repo: IKeanggotaanTimRepository) {}

  async execute(
    timKerjaId: string
  ): Promise<Result<ListRiwayatTimKerjaResult, DomainError>> {
    return ok({ rows: await this.repo.findRiwayatByTim(timKerjaId) });
  }
}
