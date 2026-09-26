import { z } from "zod";
// Enum dari `enums.ts` (konstanta murni) — `client.ts` menarik runtime Prisma
// ke bundle browser saat dipakai client component.
import { JenisJabatan } from "@/generated/prisma/enums";

export const buatJabatanSchema = z.object({
  nama: z.string().min(1).max(255),
  /** Opsional: kosong berarti diturunkan dari nama. */
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  /** Opsional: kosong berarti diturunkan dari nama. */
  pimpinanUnit: z.boolean().optional(),
});

export const ubahAktifJabatanSchema = z.object({
  aktif: z.boolean(),
});

export const tambahAliasSchema = z.object({
  alias: z.string().min(1).max(255),
});

export const listKatalogJabatanSchema = z.object({
  search: z.string().optional(),
});

export const tetapkanPenggantiJabatanSchema = z.object({
  /** `null` melepas tautan pengganti. */
  digantikanOlehId: z.string().uuid().nullable(),
});

export type BuatJabatanInput = z.infer<typeof buatJabatanSchema>;
export type TambahAliasInput = z.infer<typeof tambahAliasSchema>;
export type TetapkanPenggantiJabatanInput = z.infer<
  typeof tetapkanPenggantiJabatanSchema
>;
