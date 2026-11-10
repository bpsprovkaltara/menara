import { z } from "zod";
export const abkNameMappingSchema = z.object({
  satkerId: z.string().uuid(),
  namaSumber: z.string().trim().min(1).max(200),
  pegawaiId: z.string().uuid(),
  alasan: z.string().trim().min(1).max(1000),
});
export const deleteAbkNameMappingSchema = z.object({ alasan: z.string().trim().min(1).max(1000) });
