import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import { NotFoundError, type DomainError } from "@/core/errors/domain-error";
import {
  gerbangAntrean,
  type GerbangAntrean,
} from "@/core/services/gerbang-layanan";
import { err, ok, type Result } from "@/shared-kernel/result";

export class NilaiGerbangLayanan {
  constructor(private readonly query: IGerbangLayananQuery) {}

  async execute(input: {
    satkerId: string;
  }): Promise<Result<GerbangAntrean, DomainError>> {
    const konteks = await this.query.muatKonteks(input.satkerId);
    if (!konteks) return err(new NotFoundError("Satuan kerja tidak ditemukan"));
    return ok(gerbangAntrean(konteks));
  }
}
