import { z } from "zod";

/** Skor ulang seluruh pegawai aktif untuk satu periode (MUTASI / TBIB). */
export const rescoreBatchSchema = z.object({
  periode: z.string().min(1).max(20),
});

export type RescoreBatchInput = z.infer<typeof rescoreBatchSchema>;
