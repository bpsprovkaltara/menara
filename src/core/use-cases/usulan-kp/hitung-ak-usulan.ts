import type { IUsulanKpStore } from "@/core/repositories/IUsulanKpStore";
import { resolvePakAnchor } from "@/core/use-cases/pak/resolve-pak-anchor";

export interface HitungAkUsulanResult {
  akSaatUsul: number;
  statusAk: boolean;
  /** Golongan awal yang dipakai untuk perhitungan statusAk; null bila id tidak diset. */
  golonganAwal: { id: string; kode: string; batasAtas: number | null } | null;
}

/**
 * Menghitung akSaatUsul dan statusAk secara live dari store.
 *
 * Formula:
 *   nilaiPakAwal = PenetapanPak terbaru (nilaiPakLama + nilaiAkIntegrasi), atau 0
 *   akSaatUsul   = nilaiPakAwal + Σ AkBulanan.akFinal (tahun berjalan)
 *   statusAk     = akSaatUsul >= golonganAwal.batasAtas
 *
 * Dipakai bersama oleh BuatUsulan (create-time) dan UbahStatusUsulan (live recompute A1).
 */
export async function hitungAkUsulan(
  store: Pick<
    IUsulanKpStore,
    "findLatestPakSampai" | "findAkBulananSetelah" | "findGolongan"
  >,
  pegawaiId: string,
  golonganAwalId: string | null
): Promise<HitungAkUsulanResult> {
  const now = new Date();
  const latestPak = await store.findLatestPakSampai(pegawaiId, now);
  const anchor = resolvePakAnchor(latestPak);
  const nilaiPakAwal = anchor?.nilaiPakAwal ?? 0;

  const tahunSekarang = now.getFullYear();
  const bulanSetelahAnchor =
    latestPak?.periodeAkhir?.getFullYear() === tahunSekarang
      ? latestPak.periodeAkhir.getMonth() + 2
      : 1;
  const akBulananRows = await store.findAkBulananSetelah(
    pegawaiId,
    tahunSekarang,
    bulanSetelahAnchor
  );
  const totalAkTahun = akBulananRows.reduce((s, r) => s + r.akFinal, 0);
  const akSaatUsul = Math.round((nilaiPakAwal + totalAkTahun) * 1e4) / 1e4;

  const golonganAwal = golonganAwalId
    ? await store.findGolongan(golonganAwalId)
    : null;

  const targetAk = anchor?.targetAk ?? golonganAwal?.batasAtas ?? null;
  const statusAk = targetAk != null ? akSaatUsul >= targetAk : false;

  return { akSaatUsul, statusAk, golonganAwal };
}
