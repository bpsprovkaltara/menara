import type { IGerbangLayananQuery } from "@/core/repositories/IGerbangLayananQuery";
import type { IPembacaTiketQuery } from "@/core/repositories/IPembacaTiketQuery";
import type { ITiketStore, LampiranBaru } from "@/core/repositories/ITiketStore";
import { ValidationError } from "@/core/errors/domain-error";
import { periksaUkuranDanJumlah } from "@/shared/utils/lampiran";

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

/**
 * Pesan sah bila berisi teks atau paling sedikit satu lampiran (spec lampiran §2).
 * Batas jumlah dan ukuran ditegakkan juga di sini, bukan hanya di route.
 */
export function periksaPesan(
  isi: string | null,
  lampiran: readonly LampiranBaru[],
): ValidationError | null {
  const galat = periksaUkuranDanJumlah(lampiran);
  if (galat) return new ValidationError(galat.pesan, { alasan: galat.alasan });
  if (!isi && lampiran.length === 0) {
    return new ValidationError("Tulis pesan atau lampirkan berkas.", { alasan: "PESAN_KOSONG" });
  }
  return null;
}
