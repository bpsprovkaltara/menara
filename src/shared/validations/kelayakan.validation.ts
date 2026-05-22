import { z } from "zod";
import { ModulPoin } from "@/generated/prisma/client";

export const rankingKelayakanSchema = z.object({
  modul: z.nativeEnum(ModulPoin),
  periode: z.string().min(1).max(20),
});

export type RankingKelayakanInput = z.infer<typeof rankingKelayakanSchema>;
