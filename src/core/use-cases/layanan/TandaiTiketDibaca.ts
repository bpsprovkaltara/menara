import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";

export class TandaiTiketDibaca {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
  }): Promise<Result<void, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, pembaca } = berizin.value;
    await this.deps.tiket.tandaiDibaca(
      tiket.id,
      pembaca.pegawaiId as string, // dijamin non-null oleh muatTiketBerizin
      jamSekarang(this.deps),
    );
    return ok(undefined);
  }
}
