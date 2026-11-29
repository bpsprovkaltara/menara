import type { ITiketStore, TiketRow } from "@/core/repositories/ITiketStore";
import type { PembacaTiketTermuat } from "@/core/repositories/IPembacaTiketQuery";
import { NotFoundError, type DomainError } from "@/core/errors/domain-error";
import {
  bolehMelihatTiket,
  bolehMenjawabTiket,
  gerbangAntrean,
  type GerbangAntrean,
} from "@/core/services/gerbang-layanan";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { PortLayanan } from "./deps";

export type PeranSaya = "PEMILIK" | "PENJAWAB" | "PEMBACA";

export interface TiketBerizin {
  tiket: TiketRow;
  pembaca: PembacaTiketTermuat;
  /** `pembaca.pegawaiId` yang sudah dipastikan tidak null. */
  pegawaiId: string;
  gerbang: GerbangAntrean;
  peranSaya: PeranSaya;
}

export const GERBANG_TERTUTUP: GerbangAntrean = {
  terbuka: false,
  alasan: "PETUGAS_KOSONG",
  petugas: [],
};

/**
 * Pintu tunggal akses per objek (spec §7.3). Tiket tidak ada dan tiket yang
 * tidak boleh dilihat sama-sama 404 dengan pesan seragam (anti-enumerasi).
 */
export async function muatTiketBerizin(
  port: PortLayanan & { tiket: ITiketStore },
  userId: string,
  tiketId: string,
): Promise<Result<TiketBerizin, DomainError>> {
  const tidakDitemukan = () => err(new NotFoundError("Tiket tidak ditemukan"));
  const [tiket, pembaca] = await Promise.all([
    port.tiket.cariTiket(tiketId),
    port.pembaca.muatPembaca(userId),
  ]);
  if (!tiket || pembaca.pegawaiId === null) return tidakDitemukan();

  const konteks = await port.gerbang.muatKonteks(tiket.satkerId);
  const gerbang = konteks ? gerbangAntrean(konteks) : GERBANG_TERTUTUP;
  const ringkas = {
    pemilikPegawaiId: tiket.pemilikPegawaiId,
    jalur: tiket.jalur,
    dikecualikanPegawaiIds: tiket.dikecualikanPegawaiIds,
  };
  if (!bolehMelihatTiket(ringkas, pembaca, gerbang)) return tidakDitemukan();

  const peranSaya: PeranSaya =
    pembaca.pegawaiId === tiket.pemilikPegawaiId
      ? "PEMILIK"
      : bolehMenjawabTiket(ringkas, pembaca, gerbang)
        ? "PENJAWAB"
        : "PEMBACA";
  return ok({ tiket, pembaca, pegawaiId: pembaca.pegawaiId, gerbang, peranSaya });
}
