import { z } from "zod";

const tanpaNul = (s: string) => !s.includes("\u0000");
const teks = (min: number, max: number) =>
  z.string().trim().min(min).max(max).refine(tanpaNul, "Karakter tidak valid");

/** Batas panjang dipakai bersama schema dan form. */
export const BATAS_TIKET = { judulMin: 5, judulMaks: 150, isiMaks: 5000 } as const;

const judul = teks(BATAS_TIKET.judulMin, BATAS_TIKET.judulMaks);
const uraian = teks(1, BATAS_TIKET.isiMaks);
const catatan = teks(1, 2000);

// R1 hanya konsultasi. R2 menambah perubahan data, R3 nomor SK (spec §10.3).
const konsultasi = z
  .object({
    laci: z.literal("KONSULTASI"),
    judul,
    uraian,
    kirimKeProvinsi: z.boolean(),
  })
  .strict();

export const buatTiketSchema = konsultasi;
export type BuatTiketInput = z.infer<typeof buatTiketSchema>;

export const balasTiketSchema = z.object({ isi: uraian }).strict();
export type BalasTiketInput = z.infer<typeof balasTiketSchema>;

export const ubahStatusTiketSchema = z
  .object({
    ke: z.literal("SELESAI"), // R2: DIKABULKAN, DITOLAK, DITERUSKAN, DIBATALKAN
    catatan: catatan.optional(),
  })
  .strict();
export type UbahStatusTiketInput = z.infer<typeof ubahStatusTiketSchema>;
