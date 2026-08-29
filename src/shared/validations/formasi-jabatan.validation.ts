import { z } from "zod";
// Import enum dari `enums.ts` (pure constants) — bukan `client.ts` yang
// menarik runtime Prisma ke bundle browser saat dipakai client component.
import { JenisJabatan } from "@/generated/prisma/enums";

// Kursi dibuat dengan MENUNJUK jabatan di katalog. Nama, jenis, dan jenjang
// tidak diterima di sini — ketiganya melekat pada katalog, dan menerimanya per
// kursi adalah asal dari peta jabatan yang tidak konsisten antar satker.
export const createFormasiJabatanSchema = z.object({
  satkerId: z.string().uuid(),
  jabatanId: z.string().uuid(),
});

export const updateFormasiJabatanSchema = z.object({
  satkerId: z.string().uuid().optional(),
  jabatanId: z.string().uuid().optional(),
});

export const listFormasiJabatanSchema = z.object({
  search: z.string().optional(),
  satkerId: z.string().uuid().optional(),
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  jenjangJabatanId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateFormasiJabatanInput = z.infer<
  typeof createFormasiJabatanSchema
>;
export type UpdateFormasiJabatanInput = z.infer<
  typeof updateFormasiJabatanSchema
>;
export type ListFormasiJabatanInput = z.infer<typeof listFormasiJabatanSchema>;
