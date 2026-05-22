import { z } from "zod";

export const hitungSkorMutasiSchema = z.object({
  pegawaiId: z.string().uuid(),
  periode: z.string().min(1).max(20),
  jenisMutasi: z.string().max(100).nullable().optional(),
  pengajuanMutasi: z.string().max(255).nullable().optional(),
});

export const listPenilaianMutasiSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  periode: z.string().max(20).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type HitungSkorMutasiInput = z.infer<typeof hitungSkorMutasiSchema>;
export type ListPenilaianMutasiInput = z.infer<
  typeof listPenilaianMutasiSchema
>;
