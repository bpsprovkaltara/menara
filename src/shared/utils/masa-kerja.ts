/**
 * Helper perhitungan durasi kepegawaian.
 *
 * Masa kerja & usia adalah nilai TURUNAN — selalu dihitung dari tanggal jangkar
 * (`tmtCpns`, `tanggalLahir`), tidak pernah disimpan. Lihat ADR 0004.
 */

export interface Durasi {
  tahun: number;
  bulan: number;
}

/** Durasi (tahun & bulan penuh) dari `mulai` sampai `sampai` (default: hari ini). */
export function hitungDurasi(
  mulai: Date | null | undefined,
  sampai: Date = new Date()
): Durasi | null {
  if (!mulai) return null;
  let totalBulan =
    (sampai.getFullYear() - mulai.getFullYear()) * 12 +
    (sampai.getMonth() - mulai.getMonth());
  if (sampai.getDate() < mulai.getDate()) totalBulan -= 1;
  if (totalBulan < 0) totalBulan = 0;
  return { tahun: Math.floor(totalBulan / 12), bulan: totalBulan % 12 };
}

/** Masa kerja pegawai, dihitung dari TMT CPNS. */
export function hitungMasaKerja(
  tmtCpns: Date | null | undefined,
  sampai?: Date
): Durasi | null {
  return hitungDurasi(tmtCpns, sampai);
}

/** Usia dalam tahun penuh dari tanggal lahir. */
export function hitungUsia(
  tanggalLahir: Date | null | undefined,
  sampai: Date = new Date()
): number | null {
  if (!tanggalLahir) return null;
  let usia = sampai.getFullYear() - tanggalLahir.getFullYear();
  const selisihBulan = sampai.getMonth() - tanggalLahir.getMonth();
  if (
    selisihBulan < 0 ||
    (selisihBulan === 0 && sampai.getDate() < tanggalLahir.getDate())
  ) {
    usia -= 1;
  }
  return usia;
}

/** Format durasi menjadi teks "X tahun Y bulan". */
export function formatDurasi(durasi: Durasi | null): string {
  if (!durasi) return "-";
  return `${durasi.tahun} tahun ${durasi.bulan} bulan`;
}
