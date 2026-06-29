import { z } from "zod";

export const upsertAkBulananSchema = z
  .object({
    pegawaiId: z.string().uuid(),
    tahun: z.coerce.number().int().min(2000).max(2100),
    bulan: z.coerce.number().int().min(1).max(12),
    predikatSkpId: z.string().uuid().optional().nullable(),
    akManual: z.coerce.number().min(0).optional().nullable(),
    catatan: z.string().max(500).optional().nullable(),
  })
  .refine((d) => d.akManual != null || !!d.predikatSkpId, {
    message: "Isi salah satu: predikat SKP atau AK manual.",
    path: ["predikatSkpId"],
  });

export const listAkBulananSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  tahun: z.coerce.number().int().min(2000).max(2100).optional(),
  bulan: z.coerce.number().int().min(1).max(12).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(200).optional().default(100),
});

export type UpsertAkBulananInput = z.infer<typeof upsertAkBulananSchema>;
export type ListAkBulananInput = z.infer<typeof listAkBulananSchema>;
