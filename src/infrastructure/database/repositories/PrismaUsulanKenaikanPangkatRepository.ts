import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IUsulanKenaikanPangkatRepository,
  UsulanKenaikanPangkatFilter,
  CreateUsulanDTO,
  UpdateUsulanDTO,
} from "@/core/repositories/IUsulanKenaikanPangkatRepository";
import { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";

const include = {
  golonganAwal: { select: { kode: true } },
  golonganTujuan: { select: { kode: true } },
  periode: { select: { nama: true } },
  pegawai: { select: { namaLengkap: true, nip: true } },
} as const;

function mapToEntity(raw: {
  id: string;
  pegawaiId: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: import("@/generated/prisma/client").StatusDokumen;
  statusUjiKompetensi: import("@/generated/prisma/client").StatusUjiKompetensi;
  statusUsulan: import("@/generated/prisma/client").StatusUsulan;
  pegawaiNipSnapshot: string;
  pegawaiNamaSnapshot: string;
  golonganAwalKodeSnapshot: string | null;
  golonganTujuanKodeSnapshot: string | null;
  periodeNamaSnapshot: string | null;
  periodeTanggalEfektifSnapshot: Date | null;
  akFormulaVersion: string;
  computedAt: Date;
  catatanVerifikator: string | null;
  createdBy: string | null;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  golonganAwal?: { kode: string } | null;
  golonganTujuan?: { kode: string } | null;
  periode?: { nama: string } | null;
  pegawai?: { namaLengkap: string; nip: string } | null;
}): UsulanKenaikanPangkat {
  return UsulanKenaikanPangkat.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    periodeId: raw.periodeId,
    golonganAwalId: raw.golonganAwalId,
    golonganTujuanId: raw.golonganTujuanId,
    akSaatUsul: raw.akSaatUsul,
    statusAk: raw.statusAk,
    statusDokumen: raw.statusDokumen,
    statusUjiKompetensi: raw.statusUjiKompetensi,
    statusUsulan: raw.statusUsulan,
    pegawaiNipSnapshot: raw.pegawaiNipSnapshot,
    pegawaiNamaSnapshot: raw.pegawaiNamaSnapshot,
    golonganAwalKodeSnapshot: raw.golonganAwalKodeSnapshot,
    golonganTujuanKodeSnapshot: raw.golonganTujuanKodeSnapshot,
    periodeNamaSnapshot: raw.periodeNamaSnapshot,
    periodeTanggalEfektifSnapshot: raw.periodeTanggalEfektifSnapshot,
    akFormulaVersion: raw.akFormulaVersion,
    computedAt: raw.computedAt,
    catatanVerifikator: raw.catatanVerifikator,
    createdBy: raw.createdBy,
    updatedBy: raw.updatedBy,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    golonganAwalKode: raw.golonganAwalKodeSnapshot ?? raw.golonganAwal?.kode ?? null,
    golonganTujuanKode: raw.golonganTujuanKodeSnapshot ?? raw.golonganTujuan?.kode ?? null,
    periodeNama: raw.periodeNamaSnapshot ?? raw.periode?.nama ?? null,
    pegawaiNama: raw.pegawaiNamaSnapshot ?? raw.pegawai?.namaLengkap ?? null,
    pegawaiNip: raw.pegawaiNipSnapshot ?? raw.pegawai?.nip ?? null,
  });
}

export class PrismaUsulanKenaikanPangkatRepository
  implements IUsulanKenaikanPangkatRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<UsulanKenaikanPangkat | null> {
    const raw = await this.prisma.usulanKenaikanPangkat.findUnique({
      where: { id },
      include,
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: UsulanKenaikanPangkatFilter
  ): Promise<{ data: UsulanKenaikanPangkat[]; total: number }> {
    const { page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;
    const where = {
      ...(filter.pegawaiId && { pegawaiId: filter.pegawaiId }),
      ...(filter.statusUsulan && { statusUsulan: filter.statusUsulan }),
      ...(filter.unitKerjaIds && {
        pegawai: { unitKerjaId: { in: filter.unitKerjaIds } },
      }),
    };
    const [rows, total] = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.usulanKenaikanPangkat.findMany({
        where,
        include,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      });
      const total = await tx.usulanKenaikanPangkat.count({ where });
      return [rows, total] as const;
    });
    return { data: rows.map(mapToEntity), total };
  }

  async countActive(pegawaiId: string): Promise<number> {
    return this.prisma.usulanKenaikanPangkat.count({
      where: {
        pegawaiId,
        statusUsulan: { in: ["DRAFT", "SIAP_VERIFIKASI", "SIAP_USUL"] },
      },
    });
  }

  async create(dto: CreateUsulanDTO): Promise<UsulanKenaikanPangkat> {
    const raw = await this.prisma.usulanKenaikanPangkat.create({
      data: {
        id: dto.id,
        pegawaiId: dto.pegawaiId,
        periodeId: dto.periodeId,
        golonganAwalId: dto.golonganAwalId,
        golonganTujuanId: dto.golonganTujuanId,
        akSaatUsul: dto.akSaatUsul,
        statusAk: dto.statusAk,
        statusDokumen: dto.statusDokumen,
        statusUjiKompetensi: dto.statusUjiKompetensi,
        statusUsulan: dto.statusUsulan,
        pegawaiNipSnapshot: dto.pegawaiNipSnapshot,
        pegawaiNamaSnapshot: dto.pegawaiNamaSnapshot,
        golonganAwalKodeSnapshot: dto.golonganAwalKodeSnapshot,
        golonganTujuanKodeSnapshot: dto.golonganTujuanKodeSnapshot,
        periodeNamaSnapshot: dto.periodeNamaSnapshot,
        periodeTanggalEfektifSnapshot: dto.periodeTanggalEfektifSnapshot,
        akFormulaVersion: dto.akFormulaVersion,
        computedAt: dto.computedAt,
        catatanVerifikator: dto.catatanVerifikator,
        createdBy: dto.createdBy,
      },
      include,
    });
    return mapToEntity(raw);
  }

  async update(dto: UpdateUsulanDTO): Promise<UsulanKenaikanPangkat> {
    const raw = await this.prisma.usulanKenaikanPangkat.update({
      where: { id: dto.id },
      data: {
        ...(dto.periodeId !== undefined && { periodeId: dto.periodeId }),
        ...(dto.golonganAwalId !== undefined && { golonganAwalId: dto.golonganAwalId }),
        ...(dto.golonganTujuanId !== undefined && { golonganTujuanId: dto.golonganTujuanId }),
        ...(dto.akSaatUsul !== undefined && { akSaatUsul: dto.akSaatUsul }),
        ...(dto.statusAk !== undefined && { statusAk: dto.statusAk }),
        ...(dto.statusDokumen !== undefined && { statusDokumen: dto.statusDokumen }),
        ...(dto.statusUjiKompetensi !== undefined && { statusUjiKompetensi: dto.statusUjiKompetensi }),
        ...(dto.statusUsulan !== undefined && { statusUsulan: dto.statusUsulan }),
        ...(dto.catatanVerifikator !== undefined && { catatanVerifikator: dto.catatanVerifikator }),
        ...(dto.updatedBy !== undefined && { updatedBy: dto.updatedBy }),
      },
      include,
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.usulanKenaikanPangkat.delete({ where: { id } });
  }
}
