import { z } from "zod";

export const setSkpTahunanSchema = z.object({
  pegawaiId: z.string().uuid(),
  tahun: z.coerce.number().int().min(2000).max(2100),
  predikatSkpId: z.string().uuid(),
});

export const listSkpTahunanSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  tahun: z.coerce.number().int().min(2000).max(2100).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type SetSkpTahunanInput = z.infer<typeof setSkpTahunanSchema>;
export type ListSkpTahunanInput = z.infer<typeof listSkpTahunanSchema>;
