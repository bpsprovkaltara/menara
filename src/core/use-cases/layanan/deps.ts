import type { ITiketStore } from "@/core/repositories/ITiketStore";
import type { PortLayanan } from "./KapasitasLayanan";

/** Port yang dipakai semua use case tiket. `jam` diinjeksikan supaya waktu bisa diuji. */
export interface DepsTiket extends PortLayanan {
  tiket: ITiketStore;
  jam?: () => Date;
}

export const jamSekarang = (deps: DepsTiket): Date => (deps.jam ?? (() => new Date()))();
