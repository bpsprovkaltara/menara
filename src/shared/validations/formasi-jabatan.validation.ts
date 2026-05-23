import { z } from "zod";
import { JenisJabatan } from "@/generated/prisma/client";

export const createFormasiJabatanSchema = z.object({
  satkerId: z.string().uuid(),
  namaJabatan: z.string().min(1).max(255),
  jenisJabatan: z.nativeEnum(JenisJabatan),
  jenjangJabatanId: z.string().uuid().nullable().optional(),
});

export const updateFormasiJabatanSchema = z.object({
  satkerId: z.string().uuid().optional(),
  namaJabatan: z.string().min(1).max(255).optional(),
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  jenjangJabatanId: z.string().uuid().nullable().optional(),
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
