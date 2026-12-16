/** Schema surat tugas, dipakai bersama form dan route (spec surat tugas §6). */

import { z } from "zod";
import {
  BATAS_SURAT_TUGAS as B,
  SEBUTAN_PENANDATANGAN,
  periksaSuratTugas,
} from "@/core/services/surat-tugas";

const tanpaNul = (s: string) => !s.includes("\u0000");

const wajib = (label: string, maks: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} wajib diisi.`)
    .max(maks, `${label} paling banyak ${maks} karakter.`)
    .refine(tanpaNul, `${label} berisi karakter tidak valid.`);

/** Teks opsional: kosong menjadi `null`. */
const opsional = (label: string, maks: number) =>
  z
    .string()
    .trim()
    .max(maks, `${label} paling banyak ${maks} karakter.`)
    .refine(tanpaNul, `${label} berisi karakter tidak valid.`)
    .nullish()
    .transform((s) => s || null);

const tanggal = (label: string) => z.iso.date(`${label} wajib berupa tanggal yang sah.`);

/** Mitra yang diketik atau diimpor dari ekspor sistem mitra; satu aturan untuk keduanya. */
export const mitraSchema = z
  .object({
    jenis: z.literal("MITRA"),
    nama: wajib("Nama mitra", B.namaMaks),
    posisi: wajib("Posisi mitra", B.jabatanMaks),
    sobatId: opsional("SOBAT ID", B.nomorIndukMaks).refine(
      (s) => s === null || /^[0-9]+$/.test(s),
      "SOBAT ID hanya berisi angka.",
    ),
  })
  .strict();

const penerima = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("PEGAWAI"), pegawaiId: z.guid() }).strict(),
  mitraSchema,
]);

const dasarSuratTugas = z.object({
  kegiatan: wajib("Kegiatan", B.kegiatanMaks),
  lokasi: wajib("Lokasi", B.lokasiMaks),
  tanggalMulai: tanggal("Tanggal mulai"),
  tanggalSelesai: tanggal("Tanggal selesai"),
  untuk: wajib("Untuk", B.untukMaks),
  rujukanPengirim: opsional("Pengirim rujukan", B.rujukanPengirimMaks),
  rujukanNomor: opsional("Nomor rujukan", B.rujukanNomorMaks),
  rujukanTanggal: z
    .union([tanggal("Tanggal rujukan"), z.literal("")])
    .nullish()
    .transform((s) => s || null),
  penerima: z.array(penerima),
});

const periksaLintasBidang = (isian: Parameters<typeof periksaSuratTugas>[0], ctx: z.RefinementCtx) => {
  const galat = periksaSuratTugas(isian);
  if (galat) ctx.addIssue({ code: "custom", path: [galat.bidang], message: galat.pesan });
};

export const suratTugasSchema = dasarSuratTugas.strict().superRefine(periksaLintasBidang);

/** Sunting petugas (spec §8.2): isian pemohon ditambah isi baku, nomor, tanggal surat, dan penandatangan. */
export const suratTugasPetugasSchema = dasarSuratTugas
  .extend({
    menimbang: wajib("Menimbang", B.menimbangMaks),
    mengingat: z
      .array(wajib("Butir mengingat", B.mengingatTeksMaks))
      .max(B.mengingatButirMaks, `Mengingat paling banyak ${B.mengingatButirMaks} butir.`),
    nomor: opsional("Nomor surat", B.nomorMaks),
    tanggalSurat: z
      .union([tanggal("Tanggal surat"), z.literal("")])
      .nullish()
      .transform((s) => s || null),
    penandatanganPegawaiId: z.guid().nullish().transform((s) => s ?? null),
    penandatanganSebutan: z.enum(SEBUTAN_PENANDATANGAN).nullish().transform((s) => s ?? null),
  })
  .strict()
  .superRefine((isian, ctx) => {
    periksaLintasBidang(isian, ctx);
    if (isian.penandatanganSebutan && !isian.penandatanganPegawaiId) {
      ctx.addIssue({
        code: "custom",
        path: ["penandatanganSebutan"],
        message: "Sebutan Plh. atau Plt. hanya untuk penandatangan selain kepala satker.",
      });
    }
  });
