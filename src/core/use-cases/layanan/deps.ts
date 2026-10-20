import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import type { IPembacaTiketQuery } from "@/core/repositories/IPembacaTiketQuery";
import type { ITiketStore } from "@/core/repositories/ITiketStore";

export interface PortLayanan {
  pembaca: IPembacaTiketQuery;
  gerbang: IGerbangLayananQuery;
}

/** Port yang dipakai semua use case tiket. `jam` diinjeksikan supaya waktu bisa diuji. */
export interface DepsTiket extends PortLayanan {
  tiket: ITiketStore;
  jam?: () => Date;
}

export const jamSekarang = (deps: DepsTiket): Date => (deps.jam ?? (() => new Date()))();
