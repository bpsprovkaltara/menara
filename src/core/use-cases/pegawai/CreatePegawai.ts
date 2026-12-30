import { randomUUID } from "crypto";
import {
  IPegawaiRepository,
  CreatePegawaiDTO,
} from "@/core/repositories/IPegawaiRepository";
import { Pegawai } from "@/core/entities/Pegawai";
import { ConflictError } from "@/core/errors/domain-error";
import {
  JenisJabatan,
  JenisKelamin,
  OrganizationRole,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface CreatePegawaiInput {
  kinaraUserId?: string | null;
  unitKerjaId: string;
  atasanId?: string | null;
  nip: string;
  nipBps?: string | null;
  namaLengkap: string;
  email: string;
  nomorHp?: string | null;
  username?: string | null;
  jabatan: string;
  jabatanPenugasan?: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId?: string | null;
  golongan: string;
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
  tanggalMasuk: Date;
  foto?: string | null;
}

export class CreatePegawai {
  constructor(private readonly repo: IPegawaiRepository) {}

  async execute(
    input: CreatePegawaiInput,
    actorId?: string
  ): Promise<Result<Pegawai, DomainError>> {
    const existingByNip = await this.repo.findByNip(input.nip);
    if (existingByNip) {
      return err(new ConflictError(`Pegawai dengan NIP "${input.nip}" sudah terdaftar`));
    }

    if (input.kinaraUserId) {
      const existingByKinaraId = await this.repo.findByKinaraUserId(
        input.kinaraUserId
      );
      if (existingByKinaraId) {
        return err(new ConflictError(`Pegawai dengan kinaraUserId "${input.kinaraUserId}" sudah terdaftar`
        ));
      }
    }

    const dto: CreatePegawaiDTO = {
      id: randomUUID(),
      kinaraUserId: input.kinaraUserId ?? null,
      unitKerjaId: input.unitKerjaId,
      atasanId: input.atasanId ?? null,
      nip: input.nip,
      nipBps: input.nipBps ?? null,
      namaLengkap: input.namaLengkap,
      email: input.email,
      nomorHp: input.nomorHp ?? null,
      username: input.username ?? null,
      jabatan: input.jabatan,
      jabatanPenugasan: input.jabatanPenugasan ?? null,
      jenisJabatan: input.jenisJabatan,
      jenjangJabatanId: input.jenjangJabatanId ?? null,
      golongan: input.golongan,
      golonganId: input.golonganId ?? null,
      eselon: input.eselon ?? null,
      role: input.role ?? OrganizationRole.PEGAWAI,
      status: input.status ?? StatusPegawai.AKTIF,
      statusKepegawaian: input.statusKepegawaian ?? null,
      tempatLahir: input.tempatLahir ?? null,
      tanggalLahir: input.tanggalLahir ?? null,
      jenisKelamin: input.jenisKelamin ?? null,
      agama: input.agama ?? null,
      alamatAsal: input.alamatAsal ?? null,
      pendidikanTerakhir: input.pendidikanTerakhir ?? null,
      tglIjazah: input.tglIjazah ?? null,
      tmtCpns: input.tmtCpns ?? null,
      tmtGolongan: input.tmtGolongan ?? null,
      tmtJabatan: input.tmtJabatan ?? null,
      tanggalMasuk: input.tanggalMasuk,
      foto: input.foto ?? null,
    };

    return ok(await this.repo.create(dto, actorId));
  }
}
