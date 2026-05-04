import { z } from "zod";
import { JenisJabatan, OrganizationRole, StatusPegawai } from "@/generated/prisma/client";

export const createPegawaiSchema = z.object({
  kinaraUserId: z.string().uuid(),
  unitKerjaId: z.string().uuid(),
  atasanId: z.string().uuid().nullable().optional(),
  nip: z.string().min(1).max(30),
  nipBps: z.string().max(30).nullable().optional(),
  namaLengkap: z.string().min(1).max(255),
  email: z.string().email().max(255),
  nomorHp: z.string().max(20).nullable().optional(),
  jabatan: z.string().min(1).max(255),
  jenisJabatan: z.nativeEnum(JenisJabatan),
  golongan: z.string().min(1).max(10),
  eselon: z.string().max(10).nullable().optional(),
  role: z.nativeEnum(OrganizationRole).optional(),
  status: z.nativeEnum(StatusPegawai).optional(),
  tanggalMasuk: z.coerce.date(),
  foto: z.string().url().nullable().optional(),
});

export const updatePegawaiSchema = z.object({
  unitKerjaId: z.string().uuid().optional(),
  atasanId: z.string().uuid().nullable().optional(),
  nipBps: z.string().max(30).nullable().optional(),
  namaLengkap: z.string().min(1).max(255).optional(),
  email: z.string().email().max(255).optional(),
  nomorHp: z.string().max(20).nullable().optional(),
  jabatan: z.string().min(1).max(255).optional(),
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  golongan: z.string().min(1).max(10).optional(),
  eselon: z.string().max(10).nullable().optional(),
  role: z.nativeEnum(OrganizationRole).optional(),
  status: z.nativeEnum(StatusPegawai).optional(),
  tanggalMasuk: z.coerce.date().optional(),
  foto: z.string().url().nullable().optional(),
});

export const listPegawaiSchema = z.object({
  search: z.string().optional(),
  unitKerjaId: z.string().uuid().optional(),
  atasanId: z.string().uuid().optional(),
  status: z.nativeEnum(StatusPegawai).optional(),
  jenisJabatan: z.nativeEnum(JenisJabatan).optional(),
  role: z.nativeEnum(OrganizationRole).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type CreatePegawaiInput = z.infer<typeof createPegawaiSchema>;
export type UpdatePegawaiInput = z.infer<typeof updatePegawaiSchema>;
export type ListPegawaiInput = z.infer<typeof listPegawaiSchema>;
