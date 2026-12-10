import { z } from "zod";
import { suratTugasSchema } from "./surat-tugas.validation";

const tanpaNul = (s: string) => !s.includes("\u0000");
const teks = (min: number, max: number) =>
  z.string().trim().min(min).max(max).refine(tanpaNul, "Karakter tidak valid");

/** Batas panjang dipakai bersama schema dan form. */
export const BATAS_TIKET = { judulMin: 5, judulMaks: 150, isiMaks: 5000 } as const;

/**
 * Teks pesan boleh kosong bila pesan berlampiran (spec lampiran §2); kosong menjadi
 * `null`. Syarat "teks atau lampiran" ditegakkan use case (`PESAN_KOSONG`).
 */
const teksPesan = z
  .string()
  .trim()
  .max(BATAS_TIKET.isiMaks)
  .refine(tanpaNul, "Karakter tidak valid")
  .optional()
  .transform((s) => s || null);

const judul = teks(BATAS_TIKET.judulMin, BATAS_TIKET.judulMaks);
const catatan = teks(1, 2000);
const kategoriPerubahanData = z.enum(["PRESENSI", "DATA_KEPEGAWAIAN"]);

const umum = { judul, uraian: teksPesan, kirimKeProvinsi: z.boolean() };
const konsultasi = z.object({ laci: z.literal("KONSULTASI"), ...umum }).strict();
const perubahanData = z
  .object({
    laci: z.literal("PERMINTAAN"),
    jenisPermintaan: z.literal("PERUBAHAN_DATA"),
    kategoriPerubahanData,
    ...umum,
  })
  .strict();
// SALINAN_SK masuk R2 (keputusan pemilik 2026-10-22); tanpa kategori.
const salinanSk = z
  .object({ laci: z.literal("PERMINTAAN"), jenisPermintaan: z.literal("SALINAN_SK"), ...umum })
  .strict();

// PERMINTAAN_SK (permintaan penerbitan SK baru ke SDM): judul dan uraian saja, seperti SALINAN_SK.
const permintaanSk = z
  .object({ laci: z.literal("PERMINTAAN"), jenisPermintaan: z.literal("PERMINTAAN_SK"), ...umum })
  .strict();

// Judul dibuat sistem dari kegiatan; uraian opsional (spec surat tugas §6).
const suratTugas = z
  .object({
    laci: z.literal("PERMINTAAN"),
    jenisPermintaan: z.literal("SURAT_TUGAS"),
    uraian: teksPesan,
    kirimKeProvinsi: z.boolean(),
    suratTugas: suratTugasSchema,
  })
  .strict();

// R3 menambah nomorSk (spec §10.3).
export const buatTiketSchema = z.union([
  konsultasi,
  z.discriminatedUnion("jenisPermintaan", [perubahanData, salinanSk, permintaanSk, suratTugas]),
]);
export type BuatTiketInput = z.infer<typeof buatTiketSchema>;

export const balasTiketSchema = z.object({ isi: teksPesan }).strict();
export type BalasTiketInput = z.infer<typeof balasTiketSchema>;

export const ubahStatusTiketSchema = z
  .object({
    ke: z.enum(["DIPROSES", "SELESAI", "DIKABULKAN", "DITOLAK", "DITERUSKAN", "DIBATALKAN"]),
    catatan: catatan.optional(),
  })
  .strict();
export type UbahStatusTiketInput = z.infer<typeof ubahStatusTiketSchema>;

/** Penjawab membuka permintaan dari konsultasi; entri pertama dari penjawab, wajib teks. */
export const bukaPermintaanSchema = z
  .object({
    jenisPermintaan: z.literal("PERUBAHAN_DATA"),
    kategoriPerubahanData,
    judul,
    uraian: teks(1, BATAS_TIKET.isiMaks),
  })
  .strict();
export type BukaPermintaanInput = z.infer<typeof bukaPermintaanSchema>;
