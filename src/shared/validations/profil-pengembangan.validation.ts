import { z } from "zod";

// Nilai status dibiarkan string bebas — daftar resminya hidup di `parameter_poin`
// yang dapat diubah admin, jadi tidak dikunci sebagai enum di sini.
export const setProfilPengembanganSchema = z.object({
  pegawaiId: z.string().uuid(),
  statusPasangan: z.string().max(50).nullable().optional(),
  statusOrangTua: z.string().max(50).nullable().optional(),
  pengalamanKetuaTim: z.boolean().optional(),
  pengelolaAnggaran: z.boolean().optional(),
  agenPerubahan: z.string().max(20).nullable().optional(),
  statusIst: z.string().max(20).nullable().optional(),
  statusTbIb: z.string().max(20).nullable().optional(),
});

export const getProfilPengembanganSchema = z.object({
  pegawaiId: z.string().uuid(),
});

export type SetProfilPengembanganInput = z.infer<
  typeof setProfilPengembanganSchema
>;
export type GetProfilPengembanganInput = z.infer<
  typeof getProfilPengembanganSchema
>;
