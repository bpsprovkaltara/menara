import { z } from "zod";
import {
  KategoriTiket,
  StatusTiket,
  JenisPengajuanKepegawaian,
} from "@/generated/prisma/enums";

export const createTiketSchema = z
  .object({
    kategori: z.nativeEnum(KategoriTiket),
    jenisPengajuan: z.nativeEnum(JenisPengajuanKepegawaian).optional(),
    judul: z.string().min(1, "Judul wajib diisi").max(255),
    deskripsi: z.string().min(1, "Deskripsi wajib diisi").max(5000),
  })
  .refine(
    (data) =>
      data.kategori !== "PENGAJUAN_NOMOR_SURAT" ||
      data.jenisPengajuan !== undefined,
    {
      message: "Pilih jenis pengajuan",
      path: ["jenisPengajuan"],
    }
  );

export const listTiketSchema = z.object({
  kategori: z.nativeEnum(KategoriTiket).optional(),
  status: z.nativeEnum(StatusTiket).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const replyTiketSchema = z.object({
  isi: z.string().min(1, "Pesan tidak boleh kosong").max(5000),
});

export const updateStatusTiketSchema = z.object({
  status: z.nativeEnum(StatusTiket),
});

export type CreateTiketInput = z.infer<typeof createTiketSchema>;
export type ListTiketInput = z.infer<typeof listTiketSchema>;
export type ReplyTiketInput = z.infer<typeof replyTiketSchema>;
export type UpdateStatusTiketInput = z.infer<typeof updateStatusTiketSchema>;
