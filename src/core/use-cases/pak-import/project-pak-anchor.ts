export type PakProjectionSource = "AKTUAL" | "PROYEKSI_BAIK";

export interface ProjectPakAnchorInput {
  nilaiPakAwal: number;
  koefisienTahunan: number;
  pengaliBaik: number;
  nilaiBatasBaru: number;
  actualAkByMonth: ReadonlyMap<number, number>;
}

export interface PakMonthlyProjection {
  bulan: number;
  ak: number;
  nilaiPak: number;
  sumber: PakProjectionSource;
}

export interface PakAnchorProjectionResult {
  eligibleAtStart: boolean;
  bulanKenaikanPangkat: number | null;
  proyeksi: PakMonthlyProjection[];
}

function assertFiniteNonNegative(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${field} harus berupa angka non-negatif`);
  }
}

/**
 * Builds a twelve-month PAK projection from an authoritative cumulative anchor.
 * Recorded monthly AK always wins; missing months use the "Baik" forecast.
 */
export function projectPakAnchor(
  input: ProjectPakAnchorInput
): PakAnchorProjectionResult {
  assertFiniteNonNegative(input.nilaiPakAwal, "nilaiPakAwal");
  assertFiniteNonNegative(input.koefisienTahunan, "koefisienTahunan");
  assertFiniteNonNegative(input.pengaliBaik, "pengaliBaik");
  assertFiniteNonNegative(input.nilaiBatasBaru, "nilaiBatasBaru");

  const actualAkByMonth = new Map<number, number>();
  for (const [bulan, ak] of input.actualAkByMonth) {
    if (!Number.isInteger(bulan) || bulan < 1 || bulan > 12) {
      throw new Error("bulan AK aktual harus berada pada rentang 1-12");
    }
    assertFiniteNonNegative(ak, `AK aktual bulan ${bulan}`);
    actualAkByMonth.set(bulan, ak);
  }

  const akProyeksiBulanan =
    Math.round(
      ((input.koefisienTahunan * input.pengaliBaik) / 12 + Number.EPSILON) *
        10_000
    ) / 10_000;
  const eligibleAtStart = input.nilaiPakAwal >= input.nilaiBatasBaru;

  let nilaiPak = input.nilaiPakAwal;
  let bulanKenaikanPangkat: number | null = null;
  const proyeksi = Array.from({ length: 12 }, (_, index) => {
    const bulan = index + 1;
    const actualAk = actualAkByMonth.get(bulan);
    const ak = actualAk ?? akProyeksiBulanan;
    nilaiPak += ak;

    if (
      !eligibleAtStart &&
      bulanKenaikanPangkat === null &&
      nilaiPak >= input.nilaiBatasBaru
    ) {
      bulanKenaikanPangkat = bulan;
    }

    return {
      bulan,
      ak,
      nilaiPak,
      sumber: actualAk === undefined ? "PROYEKSI_BAIK" : "AKTUAL",
    } satisfies PakMonthlyProjection;
  });

  return { eligibleAtStart, bulanKenaikanPangkat, proyeksi };
}
