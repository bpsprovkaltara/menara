/**
 * Validasi murni lampiran tiket (spec lampiran §2, ADR 0015). Tidak mengenal
 * `File`: infrastruktur membaca berkas ke bytes, modul ini memutuskan sah atau
 * tidak. Dipakai bersama form (batas dan `accept`) dan server (magic bytes).
 */

import { err, ok, type Result } from "@/shared-kernel/result";

export const BATAS_LAMPIRAN = {
  ukuranMaks: 5 * 1024 * 1024,
  jumlahMaks: 3,
  /** Badan permintaan multipart: 3 × 5 MB ditambah bidang teks. */
  badanMaks: 16 * 1024 * 1024,
  namaMaks: 120,
} as const;

export const MIME_DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document" as const;
export const MIME_LAMPIRAN = ["application/pdf", "image/jpeg", "image/png", MIME_DOCX] as const;
export type MimeLampiran = (typeof MIME_LAMPIRAN)[number];
/** Tipe yang aman dirender peramban; DOCX selalu diunduh (ADR 0015, amandemen 2026-12-10). */
export const MIME_BOLEH_INLINE: ReadonlyArray<MimeLampiran> = ["application/pdf", "image/jpeg", "image/png"];

/** Nama bidang multipart berulang, dipakai form dan route. */
export const BIDANG_LAMPIRAN = "lampiran";

/** Nilai atribut `accept` pada pemilih berkas. */
export const ACCEPT_LAMPIRAN = [...MIME_LAMPIRAN, ".docx"].join(",");

export type AlasanLampiran =
  | "LAMPIRAN_TERLALU_BESAR"
  | "LAMPIRAN_TIPE_TIDAK_DIIZINKAN"
  | "LAMPIRAN_TERLALU_BANYAK"
  | "LAMPIRAN_KOSONG";

/** Pesan galat menyebut urutan berkas, tidak pernah namanya (spec §9). */
export interface GalatLampiran {
  alasan: AlasanLampiran;
  pesan: string;
}

export interface LampiranTervalidasi {
  namaTampil: string;
  mimeType: MimeLampiran;
  ukuran: number;
  isi: Uint8Array<ArrayBuffer>;
}

const TANDA: ReadonlyArray<{ mime: MimeLampiran; bytes: readonly number[] }> = [
  { mime: "application/pdf", bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  // Tanda ZIP hanya kandidat DOCX; struktur diperiksa `periksaDocx` di server (infrastructure/layanan/docx.ts).
  { mime: MIME_DOCX, bytes: [0x50, 0x4b, 0x03, 0x04] },
];

const EKSTENSI: Record<MimeLampiran, readonly string[]> = {
  "application/pdf": ["pdf"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  [MIME_DOCX]: ["docx"],
};

/** Tipe dari magic bytes; ekstensi dan `Content-Type` klien tidak dipercaya. */
export function deteksiMime(isi: Uint8Array): MimeLampiran | null {
  return TANDA.find((t) => t.bytes.every((b, i) => isi[i] === b))?.mime ?? null;
}

/**
 * Urutan penting: NFKC lebih dulu (solidus lebar U+FF0F menjadi `/`), baru buang
 * path serta karakter kontrol dan format. Batas dihitung per code point seperti `varchar(n)`.
 * Ekstensi disesuaikan dengan tipe dari isi supaya berkas unduhan terbuka benar.
 */
export function bersihkanNamaBerkas(nama: string, mime: MimeLampiran): string {
  const dasar = (nama.normalize("NFKC").split(/[/\\]/).pop() ?? "")
    // Kontrol (Cc) dan format (Cf, termasuk bidi RLO/LRI dan zero-width): mencegah
    // injeksi header CR/LF dan nama tampil yang dipalsukan.
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .trim();
  const titik = dasar.lastIndexOf(".");
  const ext = titik > 0 ? dasar.slice(titik + 1) : "";
  const cocok = EKSTENSI[mime].includes(ext.toLowerCase());
  const akhiran = `.${cocok ? ext : EKSTENSI[mime][0]}`;
  const batang = (titik > 0 ? dasar.slice(0, titik) : dasar).replace(/^\.+/, "").trim();
  const potong = Array.from(batang || "lampiran")
    .slice(0, BATAS_LAMPIRAN.namaMaks - Array.from(akhiran).length)
    .join("");
  return `${potong}${akhiran}`;
}

/** Pemeriksaan murah sebelum isi dibaca ke memori. */
export function periksaUkuranDanJumlah(
  daftar: ReadonlyArray<{ ukuran: number }>,
): GalatLampiran | null {
  if (daftar.length > BATAS_LAMPIRAN.jumlahMaks) {
    return {
      alasan: "LAMPIRAN_TERLALU_BANYAK",
      pesan: `Paling banyak ${BATAS_LAMPIRAN.jumlahMaks} berkas per pesan.`,
    };
  }
  for (const [i, { ukuran }] of daftar.entries()) {
    if (ukuran <= 0) {
      return { alasan: "LAMPIRAN_KOSONG", pesan: `Berkas ke-${i + 1} kosong.` };
    }
    if (ukuran > BATAS_LAMPIRAN.ukuranMaks) {
      return { alasan: "LAMPIRAN_TERLALU_BESAR", pesan: `Berkas ke-${i + 1} melebihi 5 MB.` };
    }
  }
  return null;
}

/**
 * `periksaDocx` wajib diberikan agar DOCX bisa lolos: pemeriksaan struktur ZIP
 * butuh `node:zlib` sehingga tidak boleh ada di modul yang juga dimuat klien.
 * Tanpa pemeriksa, DOCX ditolak (gagal tertutup).
 */
export function validasiLampiran(
  berkas: ReadonlyArray<{ nama: string; isi: Uint8Array<ArrayBuffer> }>,
  periksaDocx?: (isi: Uint8Array) => boolean,
): Result<LampiranTervalidasi[], GalatLampiran> {
  const galat = periksaUkuranDanJumlah(berkas.map((b) => ({ ukuran: b.isi.byteLength })));
  if (galat) return err(galat);

  const hasil: LampiranTervalidasi[] = [];
  for (const [i, b] of berkas.entries()) {
    const mime = deteksiMime(b.isi);
    if (!mime || (mime === MIME_DOCX && !periksaDocx?.(b.isi))) {
      return err({
        alasan: "LAMPIRAN_TIPE_TIDAK_DIIZINKAN",
        pesan: `Berkas ke-${i + 1} bukan PDF, JPEG, PNG, atau DOCX tanpa makro.`,
      });
    }
    hasil.push({
      namaTampil: bersihkanNamaBerkas(b.nama, mime),
      mimeType: mime,
      ukuran: b.isi.byteLength,
      isi: b.isi,
    });
  }
  return ok(hasil);
}
