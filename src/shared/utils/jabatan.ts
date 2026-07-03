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
