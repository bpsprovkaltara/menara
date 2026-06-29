/**
 * Mesin proyeksi Angka Kredit (PAK) — fungsi murni, tanpa I/O.
 *
 * Spreadsheet `Proyeksi PAK.xlsx` menyembunyikan rumus ini di dalam sel
 * (dan sheet `AK 2024` sudah rusak dengan `#REF!`). Di sini ia menjadi fungsi
 * yang dapat diuji; hanya data jangkar yang disimpan di DB (lihat ADR 0004).
 *
 *   AK 1 Tahun  = koefisien_tahunan × pengali
 *   AK 1 Bulan  = AK 1 Tahun / 12
 *   PAK bulan-n = nilai_pak_awal + (AK 1 Bulan × n)
 */

/** Nama bulan Indonesia, indeks 1–12 (indeks 0 tidak dipakai). */
export const NAMA_BULAN = [
  "",
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export interface ProyeksiBulanan {
  /** 1 = Januari … 12 = Desember. */
  bulan: number;
  /** Proyeksi nilai PAK kumulatif sampai akhir bulan tersebut. */
  nilaiPak: number;
}

export interface HitungProyeksiInput {
  /** nilai_pak_lama + nilai_ak_integrasi dari penetapan PAK terakhir. */
  nilaiPakAwal: number;
  /** jenjang_jabatan.koefisien_tahunan. */
  koefisienTahunan: number;
  /** predikat_skp.pengali untuk tahun yang diproyeksikan. */
  pengali: number;
  /** golongan.batas_atas — ambang kenaikan pangkat; null bila tak diketahui. */
  batasAtas: number | null;
}

export interface HitungProyeksiOutput {
  akSatuTahun: number;
  akSatuBulan: number;
  /** 12 entri, satu per bulan. */
  proyeksi: ProyeksiBulanan[];
  /** Proyeksi PAK pada Desember. */
  pakAkhirTahun: number;
  /** Bulan pertama (1–12) saat PAK berjalan mencapai `batasAtas`; null bila tidak. */
  bulanKenaikanPangkat: number | null;
}

/** Bulatkan ke 4 desimal untuk meredam derau floating-point. */
function bulat(nilai: number): number {
  return Math.round(nilai * 1e4) / 1e4;
}

export function hitungProyeksiPak(
  input: HitungProyeksiInput
): HitungProyeksiOutput {
  const akSatuTahun = bulat(input.koefisienTahunan * input.pengali);
  const akSatuBulan = bulat(akSatuTahun / 12);

  const proyeksi: ProyeksiBulanan[] = [];
  let bulanKenaikanPangkat: number | null = null;

  for (let bulan = 1; bulan <= 12; bulan++) {
    const nilaiPak = bulat(input.nilaiPakAwal + akSatuBulan * bulan);
    proyeksi.push({ bulan, nilaiPak });
    if (
      bulanKenaikanPangkat === null &&
      input.batasAtas !== null &&
      nilaiPak >= input.batasAtas
    ) {
      bulanKenaikanPangkat = bulan;
    }
  }

  return {
    akSatuTahun,
    akSatuBulan,
    proyeksi,
    pakAkhirTahun: proyeksi[11].nilaiPak,
    bulanKenaikanPangkat,
  };
}

export interface HitungProyeksiBulananInput {
  /** nilai_pak_lama + nilai_ak_integrasi dari penetapan PAK terakhir. */
  nilaiPakAwal: number;
  /** 12 nilai AK final, indeks 0 = Januari … indeks 11 = Desember. */
  akBulanan: number[];
  /** golongan.batas_atas — ambang kenaikan pangkat; null bila tak diketahui. */
  batasAtas: number | null;
}

export interface HitungProyeksiBulananOutput {
  /** 12 entri PAK kumulatif, satu per bulan. */
  proyeksi: ProyeksiBulanan[];
  pakAkhirTahun: number;
  bulanKenaikanPangkat: number | null;
}

/**
 * Proyeksi kumulatif dari capaian AK per bulan (Mode 2 — aktual). Berbeda dari
 * `hitungProyeksiPak` yang menerapkan pengali rata; di sini tiap bulan boleh
 * punya AK berbeda. Mengakumulasi `akBulanan[i]` ke `nilaiPakAwal`.
 */
export function hitungProyeksiBulanan(
  input: HitungProyeksiBulananInput
): HitungProyeksiBulananOutput {
  const proyeksi: ProyeksiBulanan[] = [];
  let kumulatif = input.nilaiPakAwal;
  let bulanKenaikanPangkat: number | null = null;

  for (let i = 0; i < 12; i++) {
    kumulatif = bulat(kumulatif + (input.akBulanan[i] ?? 0));
    const bulan = i + 1;
    proyeksi.push({ bulan, nilaiPak: kumulatif });
    if (
      bulanKenaikanPangkat === null &&
      input.batasAtas !== null &&
      kumulatif >= input.batasAtas
    ) {
      bulanKenaikanPangkat = bulan;
    }
  }

  return {
    proyeksi,
    pakAkhirTahun: proyeksi[11].nilaiPak,
    bulanKenaikanPangkat,
  };
}

/**
 * Menentukan AK final + sumbernya untuk satu bulan. Prioritas: input manual
 * (sumber MANUAL) mengalahkan turunan predikat SKP (sumber SKP = koef/12 ×
 * pengali). Dipakai saat upsert `AkBulanan`.
 */
export function hitungAkFinal(input: {
  akManual: number | null | undefined;
  koefisienTahunan: number;
  pengali: number;
}): { akFinal: number; sumberAk: "MANUAL" | "SKP" } {
  if (input.akManual != null) {
    return { akFinal: bulat(input.akManual), sumberAk: "MANUAL" };
  }
  return {
    akFinal: bulat((input.koefisienTahunan / 12) * input.pengali),
    sumberAk: "SKP",
  };
}
