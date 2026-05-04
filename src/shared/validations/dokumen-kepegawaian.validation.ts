import { z } from "zod";
import { JenisDokumen } from "@/generated/prisma/client";

export const createDokumenKepegawaianSchema = z.object({
  pegawaiId: z.string().uuid(),
  uploadedById: z.string().uuid().nullable().optional(),
  jenis: z.nativeEnum(JenisDokumen),
  nama: z.string().min(1).max(255),
  fileUrl: z.string().url(),
  fileSize: z.number().int().positive().nullable().optional(),
  mimeType: z.string().max(100).nullable().optional(),
  keterangan: z.string().max(1000).nullable().optional(),
});

export const updateDokumenKepegawaianSchema = z.object({
  jenis: z.nativeEnum(JenisDokumen).optional(),
  nama: z.string().min(1).max(255).optional(),
  fileUrl: z.string().url().optional(),
  fileSize: z.number().int().positive().nullable().optional(),
  mimeType: z.string().max(100).nullable().optional(),
  keterangan: z.string().max(1000).nullable().optional(),
});

export const listDokumenKepegawaianSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  jenis: z.nativeEnum(JenisDokumen).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateDokumenKepegawaianInput = z.infer<typeof createDokumenKepegawaianSchema>;
export type UpdateDokumenKepegawaianInput = z.infer<typeof updateDokumenKepegawaianSchema>;
export type ListDokumenKepegawaianInput = z.infer<typeof listDokumenKepegawaianSchema>;
