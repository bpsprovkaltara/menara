import type { PrismaClient } from "@/generated/prisma/client";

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
  const latestPak = await prisma.penetapanPak.findFirst({
    where: { pegawaiId },
    orderBy: { tanggalPak: "desc" },
  });
  const nilaiPakAwal = latestPak
    ? latestPak.nilaiPakLama + latestPak.nilaiAkIntegrasi
    : 0;

  const tahunSekarang = new Date().getFullYear();
  const akBulananRows = await prisma.akBulanan.findMany({
    where: { pegawaiId, tahun: tahunSekarang },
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

  const statusAk =
    golonganAwal != null ? akSaatUsul >= golonganAwal.batasAtas : false;

  return { akSaatUsul, statusAk, golonganAwal };
}
