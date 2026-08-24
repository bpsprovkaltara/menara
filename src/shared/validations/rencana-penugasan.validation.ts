import { z } from "zod";
import { JenisRencana } from "@/generated/prisma/enums";

/**
 * `jenis` menentukan kolom mana yang wajib/harus null (lihat CHECK
 * `rencana_bentuk_kolom`), tapi validasi bentuk sesungguhnya dilakukan di
 * domain (`validateBentukKolom`) — schema ini hanya memastikan tipe & format
 * per field opsional.
 */
export const createRencanaPenugasanSchema = z.object({
  // `tahun` sengaja tidak ada di sini lagi — selalu diturunkan dari
  // `periode.tahun` di CreateRencanaPenugasan, tidak dipercaya dari klien.
  periodeId: z.string().uuid(),
  jenis: z.nativeEnum(JenisRencana),
  pegawaiId: z.string().uuid().nullable().optional(),
  formasiJabatanId: z.string().uuid().nullable().optional(),
  tanggalEfektif: z.coerce.date().nullable().optional(),
  jumlah: z.coerce.number().int().min(1).optional(),
  catatan: z.string().trim().min(1).max(500).nullable().optional(),
});

export const updateRencanaPenugasanSchema = z.object({
  tanggalEfektif: z.coerce.date().nullable().optional(),
  jumlah: z.coerce.number().int().min(1).optional(),
  catatan: z.string().trim().min(1).max(500).nullable().optional(),
});

export const listRencanaPenugasanSchema = z.object({
  // `tahun` sengaja tidak ada di sini — sumbu filter list adalah
  // `periodeId`, bukan tahun mentah (lihat ADR 2026-08-23). `tahun` pada
  // baris `RencanaPenugasan` sendiri tetap ada, hanya diturunkan dari
  // `periode.tahun` saat dibuat, bukan filter list yang membuka sumbu kedua.
  jenis: z.nativeEnum(JenisRencana).optional(),
  periodeId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreateRencanaPenugasanInput = z.infer<
  typeof createRencanaPenugasanSchema
>;
export type UpdateRencanaPenugasanInput = z.infer<
  typeof updateRencanaPenugasanSchema
>;
export type ListRencanaPenugasanInput = z.infer<
  typeof listRencanaPenugasanSchema
>;
