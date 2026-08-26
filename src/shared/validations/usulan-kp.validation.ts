import { z } from "zod";

const statusUsulanEnum = z.enum([
  "DRAFT",
  "SIAP_VERIFIKASI",
  "SIAP_USUL",
  "DIUSULKAN",
  "DITOLAK",
]);
const statusDokumenEnum = z.enum(["BELUM_LENGKAP", "LENGKAP"]);
const statusUjiKompetensiEnum = z.enum(["TIDAK_PERLU", "PERLU", "LULUS"]);

export const buatUsulanSchema = z.object({
  pegawaiId: z.string().uuid(),
  periodeId: z.string().uuid().optional().nullable(),
  golonganAwalId: z.string().uuid().optional().nullable(),
  golonganTujuanId: z.string().uuid().optional().nullable(),
  akSaatUsul: z.coerce.number().optional().nullable(),
  statusDokumen: statusDokumenEnum.optional(),
  statusUjiKompetensi: statusUjiKompetensiEnum.optional(),
  catatanVerifikator: z.string().max(1000).optional().nullable(),
});

export const updateUsulanSchema = z.object({
  periodeId: z.string().uuid().optional().nullable(),
  golonganAwalId: z.string().uuid().optional().nullable(),
  golonganTujuanId: z.string().uuid().optional().nullable(),
  akSaatUsul: z.coerce.number().optional(),
  statusAk: z.boolean().optional(),
  statusDokumen: statusDokumenEnum.optional(),
  statusUjiKompetensi: statusUjiKompetensiEnum.optional(),
  catatanVerifikator: z.string().max(1000).optional().nullable(),
});

export const ubahStatusUsulanSchema = z.object({
  statusUsulan: statusUsulanEnum,
  catatanVerifikator: z.string().max(1000).optional().nullable(),
});

export const listUsulanSchema = z.object({
  pegawaiId: z.string().uuid().optional(),
  statusUsulan: statusUsulanEnum.optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type BuatUsulanInput = z.infer<typeof buatUsulanSchema>;
export type UpdateUsulanInput = z.infer<typeof updateUsulanSchema>;
export type UbahStatusUsulanInput = z.infer<typeof ubahStatusUsulanSchema>;
export type ListUsulanInput = z.infer<typeof listUsulanSchema>;
