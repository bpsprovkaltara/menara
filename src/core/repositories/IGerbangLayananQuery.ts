import type { KonteksGerbang } from "@/core/services/gerbang-layanan";

export interface IGerbangLayananQuery {
  /** `null` bila satuan kerja tidak ada, sudah dihapus, atau `jenisSatker`-nya kosong. */
  muatKonteks(satkerId: string): Promise<KonteksGerbang | null>;
}
