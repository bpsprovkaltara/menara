import type { AktivitasItem } from "@/core/use-cases/dashboard/AktivitasTerakhir";

const SATKER_PREFIX = /^BPS (?:Provinsi Kalimantan Utara|Kabupaten |Kota )/i;

const KATA_KERJA_AKTIVITAS: Record<string, string> = {
  Ditambahkan: "menambahkan",
  Diubah: "mengubah",
  Dihapus: "menghapus",
  "Status diubah": "mengubah status",
};

export function labelSingkatSatker(nama: string): string {
  if (/^BPS Provinsi Kalimantan Utara$/i.test(nama)) return "Provinsi";
  return nama.replace(SATKER_PREFIX, "");
}

export function buatKalimatAktivitas(item: AktivitasItem): string {
  const kataKerja = KATA_KERJA_AKTIVITAS[item.aksi] ?? item.aksi.toLowerCase();
  return `${item.nama} ${kataKerja} ${item.entitas}`;
}

/**
 * Slice pemenuhan ABK (kebutuhan vs pegawai tersedia, dengan rincian pemetaan)
 * untuk satu satker atau total. Invarian: `tersedia === terpetakan +
 * belumTerpetakan + konflik` (lihat `pegawaiTersedia` di workforce-snapshot.ts).
 */
export interface PemenuhanSlice {
  kebutuhan: number;
  tersedia: number;
  terpetakan: number;
  belumTerpetakan: number;
  konflik: number;
}

/** Satu segmen terisi pada bar bertumpuk pemenuhan (jumlah > 0 saja). */
export interface SegmenPemenuhan {
  kode: "terpetakan" | "belumDipetakan" | "konflik";
  label: string;
  jumlah: number;
  /** Persen lebar terhadap skala bar (skala = max(kebutuhan, tersedia)). */
  lebar: number;
}

export interface PemenuhanHasil {
  /** Persentase sebenarnya — boleh >100 (kelebihan pegawai). */
  persen: number;
  /** max(0, kebutuhan − tersedia). */
  kekurangan: number;
  /** max(0, tersedia − kebutuhan). */
  kelebihan: number;
  /** Segmen terisi untuk bar bertumpuk, urutan tetap terpetakan → belum → konflik. */
  segmen: SegmenPemenuhan[];
  /** Persen track kosong (gap tak berlabel) — 0 saat tersedia > kebutuhan. */
  lebarSisa: number;
}

/**
 * `kebutuhan === 0` atau slice `null` (satker tanpa data ABK) → `null`, hindari
 * bagi nol dan hindari diam-diam menampilkan angka provinsi untuk satker kosong.
 */
export function hitungPemenuhan(slice: PemenuhanSlice | null): PemenuhanHasil | null {
  if (!slice || slice.kebutuhan === 0) return null;
  const { kebutuhan, tersedia, terpetakan, belumTerpetakan, konflik } = slice;
  // skala = max(kebutuhan, tersedia): supaya kasus kelebihan (tersedia > kebutuhan)
  // tetap muat 100% lebar bar, tidak meluber.
  const skala = Math.max(kebutuhan, tersedia);
  const sumberSegmen: Array<[SegmenPemenuhan["kode"], string, number]> = [
    ["terpetakan", "Terpetakan", terpetakan],
    ["belumDipetakan", "Belum dipetakan", belumTerpetakan],
    ["konflik", "Konflik", konflik],
  ];
  const segmen = sumberSegmen
    .filter(([, , jumlah]) => jumlah > 0)
    .map(([kode, label, jumlah]) => ({ kode, label, jumlah, lebar: (jumlah / skala) * 100 }));
  const lebarTerisi = segmen.reduce((total, s) => total + s.lebar, 0);
  return {
    persen: Math.round((tersedia / kebutuhan) * 100),
    kekurangan: Math.max(0, kebutuhan - tersedia),
    kelebihan: Math.max(0, tersedia - kebutuhan),
    segmen,
    lebarSisa: Math.max(0, 100 - lebarTerisi),
  };
}

type UsiaGenderSlice = { kelompok: string; lk: number; pr: number };

// Midpoint tiap band usia (dari RingkasanStatistikSDM.KELOMPOK_USIA) untuk
// mengaproksimasi rata-rata usia dari agregat band. Band terbuka (≤30, ≥51)
// pakai asumsi rentang kerja realistis (bukan 0/200) supaya tidak bias ekstrem.
const MID_USIA: Record<string, number> = {
  "≤ 30 tahun": 25,
  "31–40 tahun": 35.5,
  "41–50 tahun": 45.5,
  "≥ 51 tahun": 54.5,
};

/**
 * Rata-rata usia aproksimasi dari band `perUsiaGender`. Catatan: band ini hanya
 * menghitung pegawai dengan `jenisKelamin` LK/PR **dan** `tanggalLahir` terisi —
 * penyebutnya lebih kecil dari `agregat.total`.
 */
export function hitungRataUsia(perUsiaGender: UsiaGenderSlice[]): number | null {
  let totalUsia = 0;
  let hitung = 0;
  for (const u of perUsiaGender) {
    const c = u.lk + u.pr;
    totalUsia += (MID_USIA[u.kelompok] ?? 0) * c;
    hitung += c;
  }
  return hitung > 0 ? Math.round(totalUsia / hitung) : null;
}

/**
 * Label ringkas band usia untuk sumbu histogram di kolom hero yang sempit.
 * Map konstan (bukan parsing string `kelompok`) supaya tetap eksplisit kalau
 * `KELOMPOK_USIA` berubah — kunci yang tidak dikenal jatuh ke label penuh.
 */
export const LABEL_BAND_USIA: Record<string, string> = {
  "≤ 30 tahun": "≤30",
  "31–40 tahun": "31–40",
  "41–50 tahun": "41–50",
  "≥ 51 tahun": "≥51",
};

/**
 * Indeks band (0-3, urutan tetap sesuai `KELOMPOK_USIA`: ≤30, 31-40, 41-50, ≥51)
 * yang memuat rata-rata usia — untuk disorot di histogram. `null` bila rata-rata
 * tidak ada (array kosong atau tidak ada pegawai dengan data usia lengkap).
 */
export function bandUsiaDominan(
  perUsiaGender: UsiaGenderSlice[],
  rataUsia: number | null,
): number | null {
  if (rataUsia === null || perUsiaGender.length === 0) return null;
  if (rataUsia <= 30) return 0;
  if (rataUsia <= 40) return 1;
  if (rataUsia <= 50) return 2;
  return 3;
}
