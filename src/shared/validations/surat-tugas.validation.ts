/** Schema surat tugas, dipakai bersama form dan route (spec surat tugas §6). */

import { z } from "zod";
import { BATAS_SURAT_TUGAS as B, periksaSuratTugas } from "@/core/services/surat-tugas";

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

const penerima = z.discriminatedUnion("jenis", [
  z.object({ jenis: z.literal("PEGAWAI"), pegawaiId: z.guid() }).strict(),
  z
    .object({
      jenis: z.literal("MITRA"),
      nama: wajib("Nama mitra", B.namaMaks),
      posisi: wajib("Posisi mitra", B.jabatanMaks),
      sobatId: opsional("SOBAT ID", B.nomorIndukMaks).refine(
        (s) => s === null || /^[0-9]+$/.test(s),
        "SOBAT ID hanya berisi angka.",
      ),
    })
    .strict(),
]);

export const suratTugasSchema = z
  .object({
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
  })
  .strict()
  .superRefine((isian, ctx) => {
    const galat = periksaSuratTugas(isian);
    if (galat) ctx.addIssue({ code: "custom", path: [galat.bidang], message: galat.pesan });
  });
