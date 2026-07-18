export interface PakAnchorLike {
  nilaiAkKumulatif?: number | null;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  targetAkSnapshot?: number | null;
  koefisienTahunanSnapshot?: number | null;
  golonganKodeSnapshot?: string | null;
  jenjangNamaSnapshot?: string | null;
}

export interface ResolvedPakAnchor {
  nilaiPakAwal: number;
  targetAk: number | null;
  koefisienTahunan: number | null;
  golonganKode: string | null;
  jenjangNama: string | null;
}

/**
 * Reads the canonical snapshot while retaining compatibility with legacy rows
 * during rolling migrations and isolated unit-test doubles.
 */
export function resolvePakAnchor(
  anchor: PakAnchorLike | null,
  fallback: {
    targetAk?: number | null;
    koefisienTahunan?: number | null;
    golonganKode?: string | null;
    jenjangNama?: string | null;
  } = {}
): ResolvedPakAnchor | null {
  if (!anchor) return null;

  return {
    nilaiPakAwal:
      anchor.nilaiAkKumulatif ??
      anchor.nilaiPakLama + anchor.nilaiAkIntegrasi,
    targetAk: anchor.targetAkSnapshot ?? fallback.targetAk ?? null,
    koefisienTahunan:
      anchor.koefisienTahunanSnapshot ??
      fallback.koefisienTahunan ??
      null,
    golonganKode:
      anchor.golonganKodeSnapshot ?? fallback.golonganKode ?? null,
    jenjangNama:
      anchor.jenjangNamaSnapshot ?? fallback.jenjangNama ?? null,
  };
}

export function startOfProjectionYear(tahun: number): Date {
  return new Date(Date.UTC(tahun, 0, 1));
}
