import { z } from "zod";

/**
 * Query `?tahun=YYYY` untuk endpoint proyeksi PAK dan daftar kenaikan pangkat.
 * `tahun` opsional — route memakai tahun berjalan bila tidak diberikan.
 */
export const tahunQuerySchema = z.object({
  tahun: z.coerce.number().int().min(2000).max(2100).optional(),
});

export type TahunQueryInput = z.infer<typeof tahunQuerySchema>;
