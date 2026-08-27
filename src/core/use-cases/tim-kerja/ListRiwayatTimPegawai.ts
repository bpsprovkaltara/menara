/**
 * Modul: Use case: ListRiwayatTimPegawai
 * Tanggung jawab: Mengembalikan riwayat keanggotaan tim pegawai urut
 * tglMulai desc, disertai nama tim dan fungsi (spec §5.3). Object-level scope:
 * pegawai di luar subtree KEPALA → NotFoundError (bukan 403).
 */

import type { IKeanggotaanTimRepository, RiwayatTimPegawaiRow } from "@/core/repositories/IKeanggotaanTimRepository";
import type { IPegawaiRepository } from "@/core/repositories/IPegawaiRepository";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface ListRiwayatTimPegawaiInput {
  pegawaiId: string;
  /** Scope KEPALA; `null`/`undefined` = tanpa batas. Pegawai di luar → 404. */
  unitKerjaIds?: string[] | null;
}

export interface ListRiwayatTimPegawaiResult {
  rows: RiwayatTimPegawaiRow[];
}

export class ListRiwayatTimPegawai {
  constructor(
    private readonly keanggotaanRepo: IKeanggotaanTimRepository,
    private readonly pegawaiRepo: IPegawaiRepository,
  ) {}

  async execute(
    input: ListRiwayatTimPegawaiInput,
  ): Promise<Result<ListRiwayatTimPegawaiResult, DomainError>> {
    if (input.unitKerjaIds) {
      const pegawai = await this.pegawaiRepo.findById(input.pegawaiId);
      if (!pegawai || !input.unitKerjaIds.includes(pegawai.unitKerjaId)) {
        return err(new NotFoundError("Pegawai tidak ditemukan"));
      }
    }
    const rows = await this.keanggotaanRepo.findRiwayatByPegawai(
      input.pegawaiId,
    );
    return ok({ rows });
  }
}
