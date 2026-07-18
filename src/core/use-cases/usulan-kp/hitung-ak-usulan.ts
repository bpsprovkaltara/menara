import type { PrismaClient } from "@/generated/prisma/client";
import { resolvePakAnchor } from "@/core/use-cases/pak/resolve-pak-anchor";

export interface HitungAkUsulanResult {
  akSaatUsul: number;
  statusAk: boolean;
  /** Golongan awal yang dipakai untuk perhitungan statusAk; null bila id tidak diset. */
  golonganAwal: { id: string; kode: string; batasAtas: number } | null;
}

/**
 * Menghitung akSaatUsul dan statusAk secara live dari DB.
 *
 * Formula:
 *   nilaiPakAwal = PenetapanPak terbaru (nilaiPakLama + nilaiAkIntegrasi), atau 0
 *   akSaatUsul   = nilaiPakAwal + Σ AkBulanan.akFinal (tahun berjalan)
 *   statusAk     = akSaatUsul >= golonganAwal.batasAtas
 *
 * Dipakai bersama oleh BuatUsulan (create-time) dan UbahStatusUsulan (live recompute A1).
 */
export async function hitungAkUsulan(
  prisma: PrismaClient,
  pegawaiId: string,
  golonganAwalId: string | null
): Promise<HitungAkUsulanResult> {
  const now = new Date();
  const latestPak = await prisma.penetapanPak.findFirst({
    where: { pegawaiId, periodeAkhir: { lte: now } },
    orderBy: { periodeAkhir: "desc" },
  });
  const anchor = resolvePakAnchor(latestPak);
  const nilaiPakAwal = anchor?.nilaiPakAwal ?? 0;

  const tahunSekarang = now.getFullYear();
  const bulanSetelahAnchor =
    latestPak?.periodeAkhir?.getFullYear() === tahunSekarang
      ? latestPak.periodeAkhir.getMonth() + 2
      : 1;
  const akBulananRows = await prisma.akBulanan.findMany({
    where: {
      pegawaiId,
      tahun: tahunSekarang,
      bulan: { gte: bulanSetelahAnchor },
    },
    select: { akFinal: true },
  });
  const totalAkTahun = akBulananRows.reduce((s, r) => s + r.akFinal, 0);
  const akSaatUsul = Math.round((nilaiPakAwal + totalAkTahun) * 1e4) / 1e4;

  const golonganAwal = golonganAwalId
    ? await prisma.golongan.findUnique({
        where: { id: golonganAwalId },
        select: { id: true, kode: true, batasAtas: true },
      })
    : null;

  const targetAk = anchor?.targetAk ?? golonganAwal?.batasAtas ?? null;
  const statusAk = targetAk != null ? akSaatUsul >= targetAk : false;

  return { akSaatUsul, statusAk, golonganAwal };
}
