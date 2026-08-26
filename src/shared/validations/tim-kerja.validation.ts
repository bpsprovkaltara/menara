/**
 * Modul: Validasi Zod — tim kerja
 * Tanggung jawab: Schema validasi boundary untuk form dan route. Semua schema
 * `.strict()` (menolak field tak dikenal dgn 400, bukan diabaikan diam-diam,
 * pola unit-kerja.validation.ts). Tanggal `YYYY-MM-DD` → Date UTC midnight
 * (konsisten dgn kolom @db.Date dan effectiveOnDate).
 */

import { z } from "zod";

const tanggalEfektif = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD")
  .transform((s) => new Date(`${s}T00:00:00.000Z`));

export const createFungsiTimSchema = z
  .object({
    kode: z.string().regex(/^[A-Z_]{2,32}$/, "Kode uppercase A-Z dan _"),
    nama: z.string().min(1).max(120),
    deskripsi: z.string().max(500).optional(),
    sortOrder: z.number().optional(),
  })
  .strict();

export const updateFungsiTimSchema = z
  .object({
    nama: z.string().min(1).max(120).optional(),
    deskripsi: z.string().max(500).optional(),
    sortOrder: z.number().optional(),
  })
  .strict(); // kode tidak dapat diubah

export const createTimKerjaSchema = z
  .object({
    unitKerjaId: z.string().uuid(),
    fungsiTimId: z.string().uuid(),
    nama: z.string().max(160).optional(),
    deskripsi: z.string().optional(),
  })
  .strict();

export const updateTimKerjaSchema = z
  .object({
    nama: z.string().max(160).optional(),
    deskripsi: z.string().optional(),
  })
  .strict(); // unitKerjaId/fungsiTimId/kodeEksternal tidak dapat diubah

export const tambahAnggotaSchema = z
  .object({
    pegawaiId: z.string().uuid(),
    peran: z.enum(["KETUA", "WAKIL", "ANGGOTA"]),
    jenis: z.enum(["PRIMARY", "SECONDARY"]).default("PRIMARY"),
    tanggalEfektif,
    keterangan: z.string().optional(),
  })
  .strict();

export const ubahPeranSchema = z
  .object({
    peran: z.enum(["KETUA", "WAKIL", "ANGGOTA"]),
    tanggalEfektif,
  })
  .strict();

export const keluarkanAnggotaSchema = z
  .object({
    tanggalEfektif,
    keterangan: z.string().optional(),
  })
  .strict();

export const listTimKerjaQuerySchema = z
  .object({
    unitKerjaId: z.string().uuid().optional(),
    fungsiTimId: z.string().uuid().optional(),
    q: z.string().optional(),
    /** Alias `search` — dipakai global-search palette (pola listUnitKerjaSchema). */
    search: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
    page: z.coerce.number().int().min(1).optional().default(1),
  })
  .strict()
  .transform((data) => ({
    unitKerjaId: data.unitKerjaId,
    fungsiTimId: data.fungsiTimId,
    search: data.search ?? data.q,
    limit: data.limit,
    page: data.page,
  }));

export type CreateFungsiTimInput = z.infer<typeof createFungsiTimSchema>;
export type UpdateFungsiTimInput = z.infer<typeof updateFungsiTimSchema>;
export type CreateTimKerjaInput = z.infer<typeof createTimKerjaSchema>;
export type UpdateTimKerjaInput = z.infer<typeof updateTimKerjaSchema>;
export type TambahAnggotaInput = z.infer<typeof tambahAnggotaSchema>;
export type UbahPeranInput = z.infer<typeof ubahPeranSchema>;
export type KeluarkanAnggotaInput = z.infer<typeof keluarkanAnggotaSchema>;
export type ListTimKerjaQueryInput = z.infer<typeof listTimKerjaQuerySchema>;
