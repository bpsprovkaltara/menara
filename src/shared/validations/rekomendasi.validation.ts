import { z } from "zod";
import { ModulPoin } from "@/generated/prisma/client";

export const listRekomendasiKepalaSchema = z.object({
  periode: z.string().min(1).max(20).optional(),
  modul: z.nativeEnum(ModulPoin).optional(),
  pegawaiId: z.string().uuid().optional(),
});

export const upsertRekomendasiKepalaSchema = z.object({
  pegawaiId: z.string().uuid(),
  periode: z.string().min(1).max(20),
  modul: z.nativeEnum(ModulPoin),
  catatan: z.string().max(1000).nullable().optional(),
});

export type ListRekomendasiKepalaInput = z.infer<
  typeof listRekomendasiKepalaSchema
>;
export type UpsertRekomendasiKepalaInput = z.infer<
  typeof upsertRekomendasiKepalaSchema
>;
