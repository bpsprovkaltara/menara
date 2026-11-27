import { z } from "zod";

/** Tanggal kalender `YYYY-MM-DD` (bukan timestamp), menjadi Date UTC tengah malam. */
const tanggal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.")
  .transform((v) => new Date(`${v}T00:00:00Z`))
  .refine((d) => !Number.isNaN(d.getTime()), "Tanggal tidak valid.");

export const tetapkanPetugasLayananSchema = z.object({
  satkerId: z.string().uuid(),
  pegawaiId: z.string().uuid(),
  tanggalMulai: tanggal,
  tanggalSelesai: tanggal.nullish().transform((v) => v ?? null),
});

export const akhiriPetugasLayananSchema = z.object({
  tanggalSelesai: tanggal,
});
