import { z } from "zod";

const tanpaNul = (s: string) => !s.includes("\u0000");
const teks = (min: number, max: number) =>
  z.string().trim().min(min).max(max).refine(tanpaNul, "Karakter tidak valid");

const judul = teks(5, 150);
const uraian = teks(1, 5000);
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
