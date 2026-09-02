/**
 * Parser jabatan fungsional dari string bebas: rumpun (prefix, mis. "Pranata
 * Komputer") + jenjang (keyword baku, mis. "Ahli Muda"). Rumpun TIDAK ada di
 * skema — hanya jenjang relasional (`Pegawai.jenjangJabatanId`) — jadi rumpun
 * selalu diturunkan dari teks `Pegawai.jabatan`.
 *
 * `JENJANG_KEYWORDS` + `deriveJenjang` dipindah dari SyncPegawaiFromExcel.ts
 * (satu sumber kebenaran untuk sync Excel & agregasi dashboard).
 */

// Import TIPE saja: `JenisJabatan` di client Prisma adalah const object +
// union string, jadi ini tidak menambah impor runtime dan modul ini tetap
// aman dipakai Client Component maupun skrip di `prisma/`.
import type { JenisJabatan } from "@/generated/prisma/enums";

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

// ---------------------------------------------------------------------------
// Nama jabatan kanonis
//
// Sumber data memakai tiga ejaan berbeda untuk jabatan yang sama. Roster
// SIMPEG menempelkan unit ke nama jabatan ("Statistisi Ahli Pertama BPS
// Kabupaten/Kota") padahal unit sudah ada di `Pegawai.unitKerjaId`, dan sufiks
// itu bahkan tidak menyebut kabupaten mana. Workbook ABK punya salah ketiknya
// sendiri ("Trampil"). Fungsi di bawah menyatukan ketiganya jadi satu bentuk
// kanonis yang sama dengan nama formasi di ABK.
//
// Lihat docs/superpowers/specs/2026-08-28-katalog-jabatan-kanonis-design.md.
// ---------------------------------------------------------------------------

/**
 * Sufiks unit yang menempel di teks sumber dan tidak membawa informasi.
 * Sengaja ditulis dalam bentuk sesudah `normalisasiEjaanJabatan` — "/" pada
 * "Kabupaten/Kota" sudah jadi spasi di tahap itu.
 */
export const SUFIKS_UNIT_JABATAN = [
  "BPS Provinsi",
  "BPS Kabupaten Kota",
  "Bagian Umum",
  "Subbagian Umum",
] as const;

/**
 * Samakan ejaan tanpa membuang apa pun: lipat spasi, buang awalan "Penugasan",
 * satukan "Kabupaten/Kota" dengan "Kabupaten Kota", dan betulkan "Trampil".
 * Aturan "Trampil" dipindah ke sini dari `canonicalPositionName` di parser ABK
 * supaya tidak ada dua tabel ejaan.
 */
export function normalisasiEjaanJabatan(teks: string): string {
  return teks
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^Penugasan\s+/, "")
    .replace(/Kabupaten\s*\/\s*Kota/g, "Kabupaten Kota")
    .replace(/\bTrampil\b/gi, "Terampil")
    .trim();
}

/**
 * Bentuk banding untuk kunci alias. Disimpan apa adanya di `JabatanAlias.alias`
 * supaya pencarian jadi lookup peta biasa, bukan perbandingan berkelakuan.
 */
export function normalisasiAlias(teks: string): string {
  return normalisasiEjaanJabatan(teks).toLocaleLowerCase("id-ID");
}

/**
 * Kandidat nama jabatan kanonis dari teks sumber bebas.
 *
 * `null` berarti teksnya memang bukan nama jabatan — "Staf BPS Kabupaten/Kota"
 * dan "Fungsional Umum BPS Kabupaten/Kota" adalah keterangan kosong, dan 35
 * dari 38 orang yang memakainya ternyata punya jabatan nyata di workbook ABK.
 * Menebak dari teks justru menutupi keadaan itu.
 */
export function kandidatNamaJabatan(teks: string): string | null {
  const bersih = normalisasiEjaanJabatan(teks);
  if (!bersih) return null;

  // Pada jabatan struktural sufiksnya JUSTRU jabatannya: "Kepala Subbagian
  // Umum" tanpa "Subbagian Umum" tinggal "Kepala". Ini kasus yang paling mahal
  // kalau salah — jabatan kepala menentukan scope data role KEPALA.
  if (/^Kepala\b/.test(bersih)) return bersih;

  if (/^(Staf|Fungsional Umum)\b/.test(bersih)) return null;

  // Untuk fungsional, rumpun + jenjang sudah merupakan nama kanonisnya; apa
  // pun sesudah jenjang adalah sufiks unit yang dibuang.
  const terpisah = pisahkanRumpunJenjang(bersih);
  if (terpisah) return `${terpisah.rumpun} ${terpisah.jenjang}`;

  // Pelaksana dan struktural non-"Kepala" tidak berjenjang, jadi tidak ada
  // penanda batas yang bisa dipercaya. Biarkan utuh daripada memotong asal.
  return bersih;
}

/**
 * Jenis jabatan dari nama kanonis. Dipakai untuk MENGISI katalog `Jabatan`,
 * bukan sebagai otoritas akhir — nilai di katalog bisa dikoreksi manusia lewat
 * halaman katalog jabatan.
 *
 * Empat jabatan struktural diperiksa lebih dulu dan eksplisit. Sebelum ini ada
 * empat tabel terpisah yang tidak sepakat: "Kepala BPS Kabupaten" pernah jadi
 * `JPT` di importer pegawai sekaligus `PENGAWAS` di importer ABK, untuk orang
 * yang sama.
 */
export function deriveJenisJabatan(nama: string): JenisJabatan {
  const bersih = normalisasiEjaanJabatan(nama);

  if (bersih === "Kepala BPS Provinsi") return "JPT";
  if (/^Kepala Bagian\b/.test(bersih)) return "ADMINISTRATOR";
  if (bersih === "Kepala BPS Kabupaten Kota" || /^Kepala Subbagian\b/.test(bersih)) {
    return "PENGAWAS";
  }
  if (bersih.includes("Fungsional Umum")) return "PELAKSANA";
  if (deriveJenjang(bersih)) return "FUNGSIONAL";
  return "PELAKSANA";
}

/**
 * Apakah nama jabatan ini adalah jabatan kepala satuan kerja BPS. Dipakai
 * untuk MENGISI flag `Jabatan.kepalaSatker` saat jabatan dibuat/di-seed —
 * bukan otoritas akhir, nilai di katalog bisa dikoreksi.
 *
 * Hanya dua jabatan yang benar: "Kepala BPS Provinsi" memimpin satker
 * provinsi, "Kepala BPS Kabupaten Kota" memimpin tiap satker kabupaten/kota.
 * "Kepala Bagian Umum" dan "Kepala Subbagian Umum" memimpin bagian DI DALAM
 * satker — bukan kepala satker, jadi tidak ditandai.
 */
export function deriveKepalaSatker(nama: string): boolean {
  const bersih = normalisasiEjaanJabatan(nama);
  return bersih === "Kepala BPS Provinsi" || bersih === "Kepala BPS Kabupaten Kota";
}

/**
 * Rumpun jabatan — nama tanpa jenjang. "Statistisi Ahli Pertama",
 * "Statistisi Ahli Muda", dan "Statistisi Terampil" semuanya berumpun
 * "Statistisi".
 *
 * Dipakai untuk mengelompokkan: melihat struktur pegawai satu satker per
 * bidang keahlian, bukan per jenjang. Jabatan tanpa jenjang (struktural dan
 * pelaksana) adalah rumpunnya sendiri — "Pengolah Data" tidak punya bentuk
 * yang lebih umum, jadi memaksanya `null` justru mengeluarkannya dari
 * pengelompokan.
 */
export function deriveRumpunJabatan(nama: string): string {
  const bersih = normalisasiEjaanJabatan(nama);
  const terpisah = pisahkanRumpunJenjang(bersih);
  return terpisah ? normalisasiRumpun(terpisah.rumpun) : bersih;
}
