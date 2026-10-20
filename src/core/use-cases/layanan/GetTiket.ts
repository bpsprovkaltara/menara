import type { DomainError } from "@/core/errors/domain-error";
import type { EntriRow, TiketRow } from "@/core/repositories/ITiketStore";
import {
  bolehMembalasTiket,
  transisiTersedia,
  type StatusTiket,
} from "@/core/services/tiket-transisi";
import { ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatTiketBerizin, type PeranSaya } from "./muat-tiket-berizin";

export interface DetailTiket {
  tiket: TiketRow;
  utas: EntriRow[];
  peranSaya: PeranSaya;
  bolehMembalas: boolean;
  transisi: StatusTiket[];
  /** Gerbang satker tiket tanpa petugas: UI menampilkan penjelasan (spec §8.1). */
  gerbangKosong: boolean;
}

export class GetTiket {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
  }): Promise<Result<DetailTiket, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, gerbang, peranSaya } = berizin.value;

    const utas = await this.deps.tiket.muatUtas(tiket.id);
    const aktor = peranSaya === "PEMBACA" ? null : peranSaya;
    return ok({
      tiket,
      utas,
      peranSaya,
      bolehMembalas: peranSaya !== "PEMBACA" && bolehMembalasTiket(tiket.status),
      transisi: transisiTersedia(tiket.laci, null, tiket.status, aktor),
      // Gerbang satker hanya menjawab jalur SATKER; jalur PROVINSI tidak terpengaruh (§8.1).
      gerbangKosong: tiket.jalur === "SATKER" && gerbang.petugas.length === 0,
    });
  }
}
