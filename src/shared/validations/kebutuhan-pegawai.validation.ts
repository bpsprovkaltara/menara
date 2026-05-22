import { z } from "zod";

export const setKebutuhanPegawaiSchema = z.object({
  formasiJabatanId: z.string().uuid(),
  tahun: z.coerce.number().int().min(2000).max(2100),
  kebutuhan: z.coerce.number().int().min(0),
  existing: z.coerce.number().int().min(0),
  detail: z
    .array(
      z.object({
        jenjangJabatanId: z.string().uuid(),
        jumlah: z.coerce.number().int().min(0),
      })
    )
    .optional()
    .default([]),
});

export const listKebutuhanPegawaiSchema = z.object({
  formasiJabatanId: z.string().uuid().optional(),
  satkerId: z.string().uuid().optional(),
  tahun: z.coerce.number().int().min(2000).max(2100).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const rekapAbkSchema = z.object({
  tahun: z.coerce.number().int().min(2000).max(2100).optional(),
  satkerId: z.string().uuid().optional(),
});

export type SetKebutuhanPegawaiInput = z.infer<
  typeof setKebutuhanPegawaiSchema
>;
export type ListKebutuhanPegawaiInput = z.infer<
  typeof listKebutuhanPegawaiSchema
>;
export type RekapAbkInput = z.infer<typeof rekapAbkSchema>;
