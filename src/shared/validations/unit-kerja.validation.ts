import { z } from "zod";

export const createUnitKerjaSchema = z.object({
  code: z.string().min(1).max(20),
  name: z.string().min(1).max(255),
  level: z.number().int().min(1).max(10),
  parentId: z.string().uuid().nullable().optional(),
  kepalaId: z.string().uuid().nullable().optional(),
  sortOrder: z.number().optional(),
  createdById: z.string().uuid().nullable().optional(),
});

/**
 * `kepalaId` sengaja tidak ada di sini. Kolom itu menentukan scope data role
 * KEPALA, jadi hanya boleh ditulis lewat `PUT /api/v1/unit-kerja/:id/kepala`
 * yang memvalidasi penugasan dan mencatat audit log. `.strict()` membuat PATCH
 * yang masih mengirim `kepalaId` ditolak terang-terangan, bukan diabaikan
 * diam-diam — pemanggil lama harus tahu jalurnya berubah.
 */
export const updateUnitKerjaSchema = z
  .object({
    code: z.string().min(1).max(20).optional(),
    name: z.string().min(1).max(255).optional(),
    level: z.number().int().min(1).max(10).optional(),
    parentId: z.string().uuid().nullable().optional(),
    sortOrder: z.number().optional(),
  })
  .strict();

/** Penanda slot kepala satker — `null` mencabut penanda. */
export const tandaiSlotKepalaSchema = z.object({
  formasiJabatanId: z.string().uuid().nullable(),
});

/** Penetapan kepala satker — `null` mencabut kepala. */
export const tetapkanKepalaSatkerSchema = z.object({
  pegawaiId: z.string().uuid().nullable(),
});

export const listUnitKerjaSchema = z.object({
  search: z.string().optional(),
  parentId: z.string().uuid().optional(),
  level: z.coerce.number().int().min(1).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateUnitKerjaInput = z.infer<typeof createUnitKerjaSchema>;
export type UpdateUnitKerjaInput = z.infer<typeof updateUnitKerjaSchema>;
export type ListUnitKerjaInput = z.infer<typeof listUnitKerjaSchema>;
export type TandaiSlotKepalaInput = z.infer<typeof tandaiSlotKepalaSchema>;
export type TetapkanKepalaSatkerInput = z.infer<typeof tetapkanKepalaSatkerSchema>;
