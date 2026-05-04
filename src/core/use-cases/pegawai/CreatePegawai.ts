import { randomUUID } from "crypto";
import { IPegawaiRepository, CreatePegawaiDTO } from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { JenisJabatan, OrganizationRole, StatusPegawai } from "@/generated/prisma/client";

export interface CreatePegawaiInput {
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

export class CreatePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(input: CreatePegawaiInput): Promise<Pegawai> {
    const existingByNip = await this.repo.findByNip(input.nip);
    if (existingByNip) {
      throw new Error(`Pegawai dengan NIP "${input.nip}" sudah terdaftar`);
    }

    const existingByKinaraId = await this.repo.findByKinaraUserId(input.kinaraUserId);
    if (existingByKinaraId) {
      throw new Error(`Pegawai dengan kinaraUserId "${input.kinaraUserId}" sudah terdaftar`);
    }

    const dto: CreatePegawaiDTO = {
      id: randomUUID(),
      kinaraUserId: input.kinaraUserId,
      unitKerjaId: input.unitKerjaId,
      atasanId: input.atasanId ?? null,
      nip: input.nip,
      nipBps: input.nipBps ?? null,
      namaLengkap: input.namaLengkap,
      email: input.email,
      nomorHp: input.nomorHp ?? null,
      jabatan: input.jabatan,
      jenisJabatan: input.jenisJabatan,
      golongan: input.golongan,
      eselon: input.eselon ?? null,
      role: input.role ?? OrganizationRole.PEGAWAI,
      status: input.status ?? StatusPegawai.AKTIF,
      tanggalMasuk: input.tanggalMasuk,
      foto: input.foto ?? null,
    };

    return this.repo.create(dto);
  }
}
