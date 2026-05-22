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
