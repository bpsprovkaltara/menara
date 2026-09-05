import type { IOpsiPegawaiQuery, OpsiSatker as OpsiSatkerRow } from "@/core/repositories/IOpsiPegawaiQuery";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface OpsiSatkerResult {
  satker: OpsiSatkerRow[];
}

/** Daftar satker (unit ber-kode BPS) untuk dropdown filter dan form. */
export class OpsiSatker {
  constructor(private readonly query: IOpsiPegawaiQuery) {}

  /**
   * Tanpa argumen: satker ber-kode BPS untuk dropdown. Dengan `ids`: nama
   * satker untuk id tertentu — tanpa filter kode BPS (identitas unit).
   */
  async execute(ids?: string[]): Promise<Result<OpsiSatkerResult, DomainError>> {
    return ok({ satker: ids ? await this.query.findSatkerByIds(ids) : await this.query.findSatker() });
  }
}
