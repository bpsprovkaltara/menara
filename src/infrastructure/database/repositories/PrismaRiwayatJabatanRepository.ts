import {
  IRiwayatJabatanRepository,
  RiwayatJabatanFilter,
  CreateRiwayatJabatanDTO,
  UpdateRiwayatJabatanDTO,
} from "@/core/repositories/IRiwayatJabatanRepository";
import { RiwayatJabatan } from "@/core/entities/RiwayatJabatan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

function mapToEntity(raw: {
  id: string;
  pegawaiId: string;
  unitKerjaId: string;
  jabatan: string;
  golongan: string | null;
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
}): RiwayatJabatan {
  return RiwayatJabatan.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    unitKerjaId: raw.unitKerjaId,
    jabatan: raw.jabatan,
    golongan: raw.golongan,
    tglMulai: raw.tglMulai,
    tglSelesai: raw.tglSelesai,
    keterangan: raw.keterangan,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaRiwayatJabatanRepository implements IRiwayatJabatanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<RiwayatJabatan | null> {
    const raw = await this.prisma.riwayatJabatan.findFirst({ where: { id } });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findAll(filter: RiwayatJabatanFilter): Promise<{ data: RiwayatJabatan[]; total: number }> {
    const { pegawaiId, unitKerjaId, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.RiwayatJabatanWhereInput = {};

    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (unitKerjaId) where.unitKerjaId = unitKerjaId;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.riwayatJabatan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { tglMulai: "desc" },
      });
      const total = await tx.riwayatJabatan.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  async create(dto: CreateRiwayatJabatanDTO): Promise<RiwayatJabatan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.riwayatJabatan.create({
        data: {
          id: dto.id,
          pegawaiId: dto.pegawaiId,
          unitKerjaId: dto.unitKerjaId,
          jabatan: dto.jabatan,
          golongan: dto.golongan ?? null,
          tglMulai: dto.tglMulai,
          tglSelesai: dto.tglSelesai ?? null,
          keterangan: dto.keterangan ?? null,
        },
      })
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateRiwayatJabatanDTO): Promise<RiwayatJabatan> {
    const raw = await this.prisma.riwayatJabatan.update({
      where: { id },
      data: {
        ...(dto.unitKerjaId !== undefined && { unitKerjaId: dto.unitKerjaId }),
        ...(dto.jabatan !== undefined && { jabatan: dto.jabatan }),
        ...(dto.golongan !== undefined && { golongan: dto.golongan }),
        ...(dto.tglMulai !== undefined && { tglMulai: dto.tglMulai }),
        ...(dto.tglSelesai !== undefined && { tglSelesai: dto.tglSelesai }),
        ...(dto.keterangan !== undefined && { keterangan: dto.keterangan }),
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.riwayatJabatan.delete({ where: { id } });
  }
}
