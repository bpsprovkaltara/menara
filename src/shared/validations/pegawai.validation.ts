import { z } from "zod";
import { tanggalWajib } from "./tanggal";
import {
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";

// Aplikasi konsumen (docs/sync-api.md) mengandalkan format ini; satu NIP salah dulu menghentikan sync mereka.
const nipSchema = z.string().regex(/^\d{18}$/, "NIP harus 18 digit angka");
const nomorHpSchema = z
  .string()
  .max(20)
  .transform((value) => value.replace(/[\s.-]/g, ""))
  .pipe(z.string().regex(/^(\+?62|0)8\d{7,11}$/, "Nomor HP harus diawali 08, 628, atau +628"))
  .nullable()
  .optional();

export const createPegawaiSchema = z.object({
  kinaraUserId: z.string().uuid().nullable().optional(),
  unitKerjaId: z.string().uuid(),
  atasanId: z.string().uuid().nullable().optional(),
  nip: nipSchema,
  nipBps: z.string().max(30).nullable().optional(),
  namaLengkap: z.string().min(1).max(255),
  email: z.string().email().max(255),
  nomorHp: nomorHpSchema,
  username: z.string().max(100).nullable().optional(),
  jabatan: z.string().min(1).max(255),
  jenisJabatan: z.nativeEnum(JenisJabatan),
  jenjangJabatanId: z.string().uuid().nullable().optional(),
  golongan: z.string().min(1).max(20),
  golonganId: z.string().uuid().nullable().optional(),
  eselon: z.string().max(10).nullable().optional(),
  role: z.nativeEnum(OrganizationRole).optional(),
  status: z.nativeEnum(StatusPegawai).optional(),
  statusKepegawaian: z.nativeEnum(StatusKepegawaian).nullable().optional(),
  tempatLahir: z.string().max(255).nullable().optional(),
  tanggalLahir: z.coerce.date().nullable().optional(),
  jenisKelamin: z.nativeEnum(JenisKelamin).nullable().optional(),
  agama: z.string().max(50).nullable().optional(),
  alamatAsal: z.string().max(255).nullable().optional(),
  pendidikanTerakhir: z.string().max(255).nullable().optional(),
  tglIjazah: z.coerce.date().nullable().optional(),
  tmtCpns: z.coerce.date().nullable().optional(),
  tmtGolongan: z.coerce.date().nullable().optional(),
  tmtJabatan: z.coerce.date().nullable().optional(),
  tanggalMasuk: tanggalWajib(),
  foto: z.string().url().nullable().optional(),
});

export const updatePegawaiSchema = z.object({
  kinaraUserId: z.string().uuid().nullable().optional(),
  unitKerjaId: z.string().uuid().optional(),
  atasanId: z.string().uuid().nullable().optional(),
  nipBps: z.string().max(30).nullable().optional(),
  namaLengkap: z.string().min(1).max(255).optional(),
  email: z.string().email().max(255).optional(),
  nomorHp: nomorHpSchema,
  username: z.string().max(100).nullable().optional(),
  jabatan: z.string().min(1).max(255).optional(),
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  jenjangJabatanId: z.string().uuid().nullable().optional(),
  golongan: z.string().min(1).max(20).optional(),
  golonganId: z.string().uuid().nullable().optional(),
  eselon: z.string().max(10).nullable().optional(),
  role: z.nativeEnum(OrganizationRole).optional(),
  status: z.nativeEnum(StatusPegawai).optional(),
  statusKepegawaian: z.nativeEnum(StatusKepegawaian).nullable().optional(),
  tempatLahir: z.string().max(255).nullable().optional(),
  tanggalLahir: z.coerce.date().nullable().optional(),
  jenisKelamin: z.nativeEnum(JenisKelamin).nullable().optional(),
  agama: z.string().max(50).nullable().optional(),
  alamatAsal: z.string().max(255).nullable().optional(),
  pendidikanTerakhir: z.string().max(255).nullable().optional(),
  tglIjazah: z.coerce.date().nullable().optional(),
  tmtCpns: z.coerce.date().nullable().optional(),
  tmtGolongan: z.coerce.date().nullable().optional(),
  tmtJabatan: z.coerce.date().nullable().optional(),
  tanggalMasuk: tanggalWajib().optional(),
  foto: z.string().url().nullable().optional(),
});

export const listPegawaiSchema = z.object({
  search: z.string().optional(),
  unitKerjaId: z.string().uuid().optional(),
  atasanId: z.string().uuid().optional(),
  status: z.nativeEnum(StatusPegawai).optional(),
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  jenjangJabatanId: z.string().uuid().optional(),
  statusKepegawaian: z.nativeEnum(StatusKepegawaian).optional(),
  jenisKelamin: z.nativeEnum(JenisKelamin).optional(),
  role: z.nativeEnum(OrganizationRole).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreatePegawaiInput = z.infer<typeof createPegawaiSchema>;
export type UpdatePegawaiInput = z.infer<typeof updatePegawaiSchema>;
export type ListPegawaiInput = z.infer<typeof listPegawaiSchema>;
