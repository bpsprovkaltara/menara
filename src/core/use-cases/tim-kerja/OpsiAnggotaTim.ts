import type { IOpsiPegawaiQuery, OpsiPegawaiAktif } from "@/core/repositories/IOpsiPegawaiQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface OpsiAnggotaTimResult {
  pegawai: OpsiPegawaiAktif[];
}

/**
 * Kandidat anggota tim: pegawai aktif dengan satkernya, field minimal tanpa
 * PII, untuk drawer penambahan anggota tim.
 */
export class OpsiAnggotaTim {
  constructor(private readonly query: IOpsiPegawaiQuery) {}

  async execute(): Promise<Result<OpsiAnggotaTimResult, DomainError>> {
    return ok({ pegawai: await this.query.findPegawaiAktif() });
  }
}
