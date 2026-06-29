import { z } from "zod";

export const upsertPeriodeKenaikanPangkatSchema = z.object({
  id: z.string().uuid().optional(),
  tahun: z.coerce.number().int().min(2000).max(2100),
  nama: z.string().min(1).max(120),
  /** Format "YYYY-MM-DD" */
  tanggalEfektif: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD"),
  aktif: z.boolean().default(true),
  catatan: z.string().max(500).optional().nullable(),
});

export const listPeriodeKenaikanPangkatSchema = z.object({
  tahun: z.coerce.number().int().min(2000).max(2100).optional(),
  aktif: z
    .string()
    .optional()
    .transform((v) => (v === "true" ? true : v === "false" ? false : undefined)),
});

export type UpsertPeriodeKenaikanPangkatInput = z.infer<typeof upsertPeriodeKenaikanPangkatSchema>;
export type ListPeriodeKenaikanPangkatInput = z.infer<typeof listPeriodeKenaikanPangkatSchema>;
