import { z } from "zod";
import { StatusPengisian } from "@/generated/prisma/enums";

export const createPenugasanJabatanSchema = z.object({
  formasiJabatanId: z.string().uuid(),
  pegawaiId: z.string().uuid(),
  statusPengisian: z.nativeEnum(StatusPengisian),
  tglMulai: z.coerce.date().nullable().optional(),
  tglSelesai: z.coerce.date().nullable().optional(),
});

export const updatePenugasanJabatanSchema = z.object({
  statusPengisian: z.nativeEnum(StatusPengisian).optional(),
  tglMulai: z.coerce.date().nullable().optional(),
  tglSelesai: z.coerce.date().nullable().optional(),
});

export const listPenugasanJabatanSchema = z.object({
  formasiJabatanId: z.string().uuid().optional(),
  pegawaiId: z.string().uuid().optional(),
  // Query string "true"/"false" → boolean; hindari z.coerce.boolean()
  // yang menganggap "false" sebagai truthy.
  aktif: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreatePenugasanJabatanInput = z.infer<
  typeof createPenugasanJabatanSchema
>;
export type UpdatePenugasanJabatanInput = z.infer<
  typeof updatePenugasanJabatanSchema
>;
export type ListPenugasanJabatanInput = z.infer<
  typeof listPenugasanJabatanSchema
>;

/**
 * Penempatan banyak pegawai sekaligus dari papan penempatan satker.
 * Batasnya 200 baris — satu satker terbesar pun jauh di bawah itu, dan batas
 * ini menahan payload yang tidak masuk akal.
 */
export const penempatanMassalSchema = z.object({
  satkerId: z.string().uuid(),
  baris: z
    .array(
      z.object({
        pegawaiId: z.string().uuid(),
        formasiJabatanId: z.string().uuid(),
        statusPengisian: z.nativeEnum(StatusPengisian).default("DEFINITIF"),
        tglMulai: z.coerce.date().nullable().optional(),
      })
    )
    .min(1)
    .max(200),
});
