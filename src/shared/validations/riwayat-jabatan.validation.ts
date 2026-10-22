import { z } from "zod";
import { tanggalWajib } from "./tanggal";

export const createRiwayatJabatanSchema = z.object({
  pegawaiId: z.string().uuid(),
  unitKerjaId: z.string().uuid(),
  jabatan: z.string().min(1).max(255),
  golongan: z.string().max(10).nullable().optional(),
  tglMulai: tanggalWajib(),
  tglSelesai: z.coerce.date().nullable().optional(),
  keterangan: z.string().max(1000).nullable().optional(),
});

export const updateRiwayatJabatanSchema = z.object({
  unitKerjaId: z.string().uuid().optional(),
  jabatan: z.string().min(1).max(255).optional(),
  golongan: z.string().max(10).nullable().optional(),
  tglMulai: tanggalWajib().optional(),
  tglSelesai: z.coerce.date().nullable().optional(),
  keterangan: z.string().max(1000).nullable().optional(),
});

export const listRiwayatJabatanSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  unitKerjaId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateRiwayatJabatanInput = z.infer<typeof createRiwayatJabatanSchema>;
export type UpdateRiwayatJabatanInput = z.infer<typeof updateRiwayatJabatanSchema>;
export type ListRiwayatJabatanInput = z.infer<typeof listRiwayatJabatanSchema>;
