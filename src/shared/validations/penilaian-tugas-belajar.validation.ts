import { z } from "zod";

export const hitungSkorTugasBelajarSchema = z.object({
  pegawaiId: z.string().uuid(),
  periode: z.string().min(1).max(20),
  jenjangTujuan: z.string().max(100).nullable().optional(),
});

export const listPenilaianTugasBelajarSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  periode: z.string().max(20).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type HitungSkorTugasBelajarInput = z.infer<
  typeof hitungSkorTugasBelajarSchema
>;
export type ListPenilaianTugasBelajarInput = z.infer<
  typeof listPenilaianTugasBelajarSchema
>;
