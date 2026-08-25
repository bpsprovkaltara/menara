/**
 * Modul: Use case: ListRiwayatTimPegawai
 * Tanggung jawab: Mengembalikan riwayat keanggotaan tim pegawai urut
 * tglMulai desc, disertai nama tim dan fungsi (spec §5.3). Delegasi penuh ke
 * port — join nama ada di adapter.
 */

import type { IKeanggotaanTimRepository, RiwayatTimPegawaiRow } from "@/core/repositories/IKeanggotaanTimRepository";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface ListRiwayatTimPegawaiInput {
  pegawaiId: string;
}

export interface ListRiwayatTimPegawaiResult {
  rows: RiwayatTimPegawaiRow[];
}

export class ListRiwayatTimPegawai {
  constructor(
    private readonly keanggotaanRepo: IKeanggotaanTimRepository,
  ) {}

  async execute(
    input: ListRiwayatTimPegawaiInput,
  ): Promise<Result<ListRiwayatTimPegawaiResult, DomainError>> {
    const rows = await this.keanggotaanRepo.findRiwayatByPegawai(
      input.pegawaiId,
    );
    return ok({ rows });
  }
}
