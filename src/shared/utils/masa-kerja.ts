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

/**
 * Batas Usia Pensiun (BUP) dalam tahun, dari jenis jabatan.
 * ponytail: 58 default / 60 JPT — aturan riil punya jenjang lebih rinci
 * (mis. fungsional ahli utama 65 tahun). Naikkan ke tabel BUP per jenjang
 * jabatan bila dashboard Agenda Kepegawaian butuh akurasi itu.
 */
export function bupTahun(jenisJabatan: string): number {
  return jenisJabatan === "JPT" ? 60 : 58;
}

/** Tanggal pensiun (ulang tahun ke-BUP) dari tanggal lahir + jenis jabatan. */
export function hitungTanggalPensiun(
  tanggalLahir: Date,
  jenisJabatan: string
): Date {
  const tgl = new Date(tanggalLahir);
  tgl.setFullYear(tgl.getFullYear() + bupTahun(jenisJabatan));
  return tgl;
}
