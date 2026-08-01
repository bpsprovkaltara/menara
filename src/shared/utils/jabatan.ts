/**
 * Parser jabatan fungsional dari string bebas: rumpun (prefix, mis. "Pranata
 * Komputer") + jenjang (keyword baku, mis. "Ahli Muda"). Rumpun TIDAK ada di
 * skema — hanya jenjang relasional (`Pegawai.jenjangJabatanId`) — jadi rumpun
 * selalu diturunkan dari teks `Pegawai.jabatan`.
 *
 * `JENJANG_KEYWORDS` + `deriveJenjang` dipindah dari SyncPegawaiFromExcel.ts
 * (satu sumber kebenaran untuk sync Excel & agregasi dashboard).
 */

export const JENJANG_KEYWORDS = [
  "Ahli Pertama",
  "Ahli Muda",
  "Ahli Madya",
  "Ahli Utama",
  "Penyelia",
  "Mahir",
  "Terampil",
  "Pemula",
];

// Keyword lebih panjang diprioritaskan agar tidak ada yang salah tebak jika
// suatu saat ada keyword baru yang jadi substring keyword lain.
const KEYWORDS_BY_LENGTH_DESC = [...JENJANG_KEYWORDS].sort((a, b) => b.length - a.length);

/** Cari keyword jenjang di teks jabatan bebas (dipakai saat import Excel). */
export function deriveJenjang(jabatan: string): string | null {
  return JENJANG_KEYWORDS.find((keyword) => jabatan.includes(keyword)) ?? null;
}

export interface RumpunJenjang {
  rumpun: string;
  jenjang: string;
}

/**
 * Pisahkan "Pranata Komputer Ahli Muda BPS Provinsi" → rumpun "Pranata
 * Komputer" + jenjang "Ahli Muda". Match sebagai whole word (regex `\b`) agar
 * keyword tidak salah nyantol di tengah kata lain; rumpun = prefix sebelum
 * keyword yang match, harus non-kosong (kalau tidak → bukan jabatan
 * fungsional yang valid, return null).
 *
 * `jenjangRelasional` (dari relasi `JenjangJabatan` di DB) menang atas hasil
 * parse teks bila diisi — teks `jabatan` bisa basi setelah promosi jenjang
 * tanpa update judul, sementara relasi selalu terkini.
 */
export function pisahkanRumpunJenjang(
  jabatan: string,
  jenjangRelasional?: string | null
): RumpunJenjang | null {
  let match: { keyword: string; index: number } | null = null;
  for (const keyword of KEYWORDS_BY_LENGTH_DESC) {
    const found = new RegExp(`\\b${keyword}\\b`).exec(jabatan);
    if (found && (match === null || found.index < match.index)) {
      match = { keyword, index: found.index };
    }
  }
  if (!match) return null;

  const rumpun = jabatan.slice(0, match.index).trim();
  if (!rumpun) return null;

  return { rumpun, jenjang: jenjangRelasional ?? match.keyword };
}

/**
 * Daftar rumpun jabatan fungsional BPS yang ada/mungkin ada — dasar canonical
 * untuk chart rincian supaya semua JF BPS tampil meski 0 pegawai (selaras
 * dengan KELOMPOK_GOLONGAN yang selalu render I–IV). Disusun dari inventaris
 * JF yang dipakai di seed data Menara.
 */
export const RUMPUN_JABATAN_FUNGSIONAL_BPS = [
  "Statistisi",
  "Pranata Komputer",
  "Pranata Humas",
  "Arsiparis",
  "Analis SDM Aparatur",
  "Analis Pengelolaan Keuangan APBN",
  "Pengelola Pengadaan Barang dan Jasa",
  "Pranata Keuangan APBN",
] as const;

/**
 * Normalisasi teks rumpun hasil parse — hilangkan prefix noise ("Penugasan
 * Pranata Keuangan APBN" → "Pranata Keuangan APBN") supaya JF yang sama
 * terdeteksi di agregasi walau teks `Pegawai.jabatan` berbeda format.
 */
export function normalisasiRumpun(rumpun: string): string {
  return rumpun.replace(/^Penugasan\s+/, "").trim();
}
