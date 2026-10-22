import { NotFoundError, type DomainError } from "@/core/errors/domain-error";
import type { LampiranBerisi } from "@/core/repositories/ITiketStore";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";

/**
 * Unduh satu lampiran (spec lampiran §4). Pembaca berkas = pembaca tiket.
 * Lampiran yang bukan milik tiket itu diperlakukan sama dengan tiket terlarang:
 * 404 dengan pesan seragam.
 */
export class AmbilLampiran {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    lampiranId: string;
  }): Promise<Result<LampiranBerisi, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const lampiran = await this.deps.tiket.ambilLampiran(berizin.value.tiket.id, input.lampiranId);
    return lampiran ? ok(lampiran) : err(new NotFoundError("Tiket tidak ditemukan"));
  }
}
