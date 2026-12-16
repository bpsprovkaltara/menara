import { z } from "zod";
import { JenisSatker } from "@/generated/prisma/enums";

export const createUnitKerjaSchema = z
  .object({
    code: z.string().trim().min(1).max(20),
    name: z.string().trim().min(1).max(255),
    level: z.number().int().min(1).max(2),
    parentId: z.string().uuid().nullable().optional(),
    sortOrder: z.number().optional(),
    kodeBps: z.string().trim().min(1).max(20),
    kodeOrg: z.string().trim().min(1).max(20),
    jenisSatker: z.nativeEnum(JenisSatker),
    wilayah: z.string().trim().min(1).max(100),
    jabatanKepalaId: z.string().uuid(),
    createdById: z.string().uuid().nullable().optional(),
  })
  .strict();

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
    wilayah: z.string().trim().min(1).max(100).optional(),
    jabatanKepalaId: z.string().uuid().optional(),
    /** Kosong mencabut nilai (`null`). */
    kotaPenetapan: z
      .string()
      .trim()
      .max(100)
      .transform((s) => s || null)
      .nullable()
      .optional(),
  })
  .strict();

/** Penetapan kepala unit — `null` mencabut kepala. */
export const tetapkanKepalaUnitSchema = z.object({
  pegawaiId: z.string().uuid().nullable(),
});

/** Penunjukan jabatan Kepala Bagian Umum — `null` mengosongkan pilihan. */
export const tetapkanJabatanKabagUmumSchema = z.object({
  jabatanId: z.string().uuid().nullable(),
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
export type TetapkanKepalaUnitInput = z.infer<typeof tetapkanKepalaUnitSchema>;
