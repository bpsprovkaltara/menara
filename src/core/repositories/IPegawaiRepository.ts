import { JenisJabatan, OrganizationRole, StatusPegawai } from "@/generated/prisma/client";
import { Pegawai, PegawaiProps } from "@/core/entities/Pegawai";

export interface PegawaiFilter {
  search?: string;
  unitKerjaId?: string;
  atasanId?: string;
  status?: StatusPegawai;
  jenisJabatan?: JenisJabatan;
  role?: OrganizationRole;
  page?: number;
  limit?: number;
}

export interface CreatePegawaiDTO {
  id: string;
  kinaraUserId: string;
  unitKerjaId: string;
  atasanId?: string | null;
  nip: string;
  nipBps?: string | null;
  namaLengkap: string;
  email: string;
  nomorHp?: string | null;
  jabatan: string;
  jenisJabatan: JenisJabatan;
  golongan: string;
  eselon?: string | null;
  role?: OrganizationRole;
  status?: StatusPegawai;
  tanggalMasuk: Date;
  foto?: string | null;
}

export interface UpdatePegawaiDTO {
  unitKerjaId?: string;
  atasanId?: string | null;
  nipBps?: string | null;
  namaLengkap?: string;
  email?: string;
  nomorHp?: string | null;
  jabatan?: string;
  jenisJabatan?: JenisJabatan;
  golongan?: string;
  eselon?: string | null;
  role?: OrganizationRole;
  status?: StatusPegawai;
  tanggalMasuk?: Date;
  foto?: string | null;
}

export interface IPegawaiRepository {
  findById(id: string): Promise<Pegawai | null>;
  findByNip(nip: string): Promise<Pegawai | null>;
  findByKinaraUserId(kinaraUserId: string): Promise<Pegawai | null>;
  findByIds(ids: string[]): Promise<Pegawai[]>;
  findAll(filter: PegawaiFilter): Promise<{ data: Pegawai[]; total: number }>;
  create(dto: CreatePegawaiDTO): Promise<Pegawai>;
  update(id: string, dto: UpdatePegawaiDTO): Promise<Pegawai>;
  delete(id: string): Promise<void>;
}

export type { PegawaiProps };
