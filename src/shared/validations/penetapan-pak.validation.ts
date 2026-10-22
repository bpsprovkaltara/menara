import { z } from "zod";
import { tanggalWajib } from "./tanggal";

export const createPenetapanPakSchema = z.object({
  pegawaiId: z.string().uuid(),
  golonganId: z.string().uuid().nullable().optional(),
  tanggalPak: tanggalWajib(),
  nilaiPakLama: z.coerce.number().min(0),
  nilaiAkIntegrasi: z.coerce.number().min(0).optional(),
  bahanDinilai: z.string().max(500).nullable().optional(),
});

export const updatePenetapanPakSchema = z.object({
  golonganId: z.string().uuid().nullable().optional(),
  tanggalPak: tanggalWajib().optional(),
  nilaiPakLama: z.coerce.number().min(0).optional(),
  nilaiAkIntegrasi: z.coerce.number().min(0).optional(),
  bahanDinilai: z.string().max(500).nullable().optional(),
});

export const listPenetapanPakSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreatePenetapanPakInput = z.infer<typeof createPenetapanPakSchema>;
export type UpdatePenetapanPakInput = z.infer<typeof updatePenetapanPakSchema>;
export type ListPenetapanPakInput = z.infer<typeof listPenetapanPakSchema>;
