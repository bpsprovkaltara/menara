import type {
  IOpsiPegawaiQuery,
  OpsiPegawaiAktif,
  OpsiGolongan,
  OpsiJenjang,
  OpsiSatker,
} from "@/core/repositories/IOpsiPegawaiQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface OpsiFormPegawaiResult {
  satker: OpsiSatker[];
  jenjang: OpsiJenjang[];
  golongan: OpsiGolongan[];
  atasan: OpsiPegawaiAktif[];
}

export interface OpsiFormPegawaiInput {
  /** Saat mengedit pegawai, pegawai itu sendiri bukan kandidat atasan. */
  kecualiPegawaiId?: string;
}

/**
 * Seluruh opsi drawer form pegawai (satker, jenjang, golongan, atasan) dalam
 * satu panggilan — field minimal tanpa PII supaya aman dilempar ke form.
 */
export class OpsiFormPegawai {
  constructor(private readonly query: IOpsiPegawaiQuery) {}

  async execute(
    input: OpsiFormPegawaiInput = {}
  ): Promise<Result<OpsiFormPegawaiResult, DomainError>> {
    const [satker, jenjang, golongan, atasan] = await Promise.all([
      this.query.findSatker(),
      this.query.findJenjang(),
      this.query.findGolongan(),
      this.query.findPegawaiAktif(input.kecualiPegawaiId),
    ]);
    return ok({ satker, jenjang, golongan, atasan });
  }
}
