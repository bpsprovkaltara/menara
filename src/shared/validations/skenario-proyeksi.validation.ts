import { z } from "zod";

export const detailSkenarioSchema = z.object({
  tahun: z.coerce.number().int().min(2000).max(2100),
  bulan: z.coerce.number().int().min(1).max(12),
  predikatSkpId: z.string().uuid().optional().nullable(),
  akManual: z.coerce.number().min(0).optional().nullable(),
});

export const saveSkenarioSchema = z
  .object({
    id: z.string().uuid().optional(),
    pegawaiId: z.string().uuid(),
    nama: z.string().min(1).max(120),
    jenis: z.enum([
      "FIXED_PREDIKAT",
      "CUSTOM_BULANAN",
      "MANUAL_AK",
      "AKTUAL_PLUS_PROYEKSI",
    ]),
    tahunMulai: z.coerce.number().int().min(2000).max(2100),
    bulanMulai: z.coerce.number().int().min(1).max(12),
    predikatAsumsiId: z.string().uuid().optional().nullable(),
    catatan: z.string().max(500).optional().nullable(),
    details: z.array(detailSkenarioSchema).optional().default([]),
  })
  .refine(
    (d) =>
      d.jenis === "MANUAL_AK" ||
      d.jenis === "CUSTOM_BULANAN" ||
      !!d.predikatAsumsiId,
    {
      message:
        "Predikat asumsi wajib untuk jenis FIXED_PREDIKAT dan AKTUAL_PLUS_PROYEKSI.",
      path: ["predikatAsumsiId"],
    }
  );

export const listSkenarioSchema = z.object({
  pegawaiId: z.string().uuid(),
});

export const hitungSkenarioSchema = z.object({
  pegawaiId: z.string().uuid(),
  jenis: z.enum([
    "FIXED_PREDIKAT",
    "CUSTOM_BULANAN",
    "MANUAL_AK",
    "AKTUAL_PLUS_PROYEKSI",
  ]),
  tahunMulai: z.coerce.number().int().min(2000).max(2100),
  bulanMulai: z.coerce.number().int().min(1).max(12),
  predikatAsumsiId: z.string().uuid().optional().nullable(),
  details: z.array(detailSkenarioSchema).optional().default([]),
  maxTahun: z.coerce.number().int().min(1).max(20).optional().default(12),
});

export type SaveSkenarioInput = z.infer<typeof saveSkenarioSchema>;
export type ListSkenarioInput = z.infer<typeof listSkenarioSchema>;
export type HitungSkenarioInput = z.infer<typeof hitungSkenarioSchema>;
