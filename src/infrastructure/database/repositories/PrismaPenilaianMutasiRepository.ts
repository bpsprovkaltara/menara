import { randomUUID } from "crypto";
import {
  IPenilaianMutasiRepository,
  PenilaianMutasiFilter,
  SetPenilaianMutasiDTO,
} from "@/core/repositories/IPenilaianMutasiRepository";
import { PenilaianMutasi } from "@/core/entities/PenilaianMutasi";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `penilaian_mutasi` yang dikembalikan Prisma. */
type PenilaianMutasiRow = Awaited<
  ReturnType<PrismaClient["penilaianMutasi"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: PenilaianMutasiRow): PenilaianMutasi {
  return PenilaianMutasi.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    periode: raw.periode,
    totalPoin: raw.totalPoin,
    jenisMutasi: raw.jenisMutasi,
    pengajuanMutasi: raw.pengajuanMutasi,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPenilaianMutasiRepository
  implements IPenilaianMutasiRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<PenilaianMutasi | null> {
    const raw = await this.prisma.penilaianMutasi.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: PenilaianMutasiFilter
  ): Promise<{ data: PenilaianMutasi[]; total: number }> {
    const { pegawaiId, periode, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.PenilaianMutasiWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (periode) where.periode = periode;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.penilaianMutasi.findMany({
        where,
        skip,
        take: limit,
        orderBy: { totalPoin: "desc" },
      });
      const total = await tx.penilaianMutasi.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  /** Upsert berdasarkan kunci unik `(pegawaiId, periode)`. */
  async upsert(dto: SetPenilaianMutasiDTO): Promise<PenilaianMutasi> {
    const raw = await this.prisma.penilaianMutasi.upsert({
      where: {
        pegawaiId_periode: {
          pegawaiId: dto.pegawaiId,
          periode: dto.periode,
        },
      },
      create: {
        id: randomUUID(),
        pegawaiId: dto.pegawaiId,
        periode: dto.periode,
        totalPoin: dto.totalPoin,
        jenisMutasi: dto.jenisMutasi,
        pengajuanMutasi: dto.pengajuanMutasi,
      },
      update: {
        totalPoin: dto.totalPoin,
        jenisMutasi: dto.jenisMutasi,
        pengajuanMutasi: dto.pengajuanMutasi,
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.penilaianMutasi.delete({ where: { id } });
  }
}
