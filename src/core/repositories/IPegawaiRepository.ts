import {
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";
import { Pegawai, PegawaiProps } from "@/core/entities/Pegawai";

export interface PegawaiFilter {
  search?: string;
  unitKerjaId?: string;
  /** Scope KEPALA (subtree) — dipakai di samping `unitKerjaId`, bukan pengganti. */
  unitKerjaIds?: string[];
  atasanId?: string;
  status?: StatusPegawai;
  jenisJabatan?: JenisJabatan;
  jenjangJabatanId?: string;
  statusKepegawaian?: StatusKepegawaian;
  jenisKelamin?: JenisKelamin;
  role?: OrganizationRole;
  page?: number;
  limit?: number;
}

export interface CreatePegawaiDTO {
  id: string;
  kinaraUserId: string | null;
  unitKerjaId: string;
  atasanId: string | null;
  nip: string;
  nipBps: string | null;
  namaLengkap: string;
  email: string;
  nomorHp: string | null;
  username: string | null;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  golongan: string;
  golonganId: string | null;
  eselon: string | null;
  role: OrganizationRole;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  tempatLahir: string | null;
  tanggalLahir: Date | null;
  jenisKelamin: JenisKelamin | null;
  agama: string | null;
  alamatAsal: string | null;
  pendidikanTerakhir: string | null;
  tglIjazah: Date | null;
  tmtCpns: Date | null;
  tmtGolongan: Date | null;
  tmtJabatan: Date | null;
  tanggalMasuk: Date;
  foto: string | null;
}

export interface UpdatePegawaiDTO {
  kinaraUserId?: string | null;
  unitKerjaId?: string;
  atasanId?: string | null;
  nipBps?: string | null;
  namaLengkap?: string;
  email?: string;
  nomorHp?: string | null;
  username?: string | null;
  jabatan?: string;
  jabatanPenugasan?: string | null;
  jenisJabatan?: JenisJabatan;
  jenjangJabatanId?: string | null;
  golongan?: string;
  golonganId?: string | null;
  eselon?: string | null;
  role?: OrganizationRole;
  status?: StatusPegawai;
  statusKepegawaian?: StatusKepegawaian | null;
  tempatLahir?: string | null;
  tanggalLahir?: Date | null;
  jenisKelamin?: JenisKelamin | null;
  agama?: string | null;
  alamatAsal?: string | null;
  pendidikanTerakhir?: string | null;
  tglIjazah?: Date | null;
  tmtCpns?: Date | null;
  tmtGolongan?: Date | null;
  tmtJabatan?: Date | null;
  tanggalMasuk?: Date;
  foto?: string | null;
}

export interface IPegawaiRepository {
  findById(id: string): Promise<Pegawai | null>;
  findByNip(nip: string): Promise<Pegawai | null>;
  findByKinaraUserId(kinaraUserId: string): Promise<Pegawai | null>;
  findByIds(ids: string[]): Promise<Pegawai[]>;
  findAll(filter: PegawaiFilter): Promise<{ data: Pegawai[]; total: number }>;
  /**
   * `create`/`update` yang menulis status AKTIF/CUTI juga menyediakan akun
   * `PEGAWAI` bagi pegawai yang belum pernah punya, dalam transaksi yang sama.
   */
  create(dto: CreatePegawaiDTO, actorId?: string | null): Promise<Pegawai>;
  update(id: string, dto: UpdatePegawaiDTO, actorId?: string | null): Promise<Pegawai>;
  delete(id: string): Promise<void>;
}

export type { PegawaiProps };
