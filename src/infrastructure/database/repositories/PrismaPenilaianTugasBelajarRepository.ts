import { randomUUID } from "crypto";
import {
  IPenilaianTugasBelajarRepository,
  PenilaianTugasBelajarFilter,
  SetPenilaianTugasBelajarDTO,
} from "@/core/repositories/IPenilaianTugasBelajarRepository";
import { PenilaianTugasBelajar } from "@/core/entities/PenilaianTugasBelajar";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `penilaian_tugas_belajar` yang dikembalikan Prisma. */
type PenilaianTugasBelajarRow = Awaited<
  ReturnType<PrismaClient["penilaianTugasBelajar"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: PenilaianTugasBelajarRow): PenilaianTugasBelajar {
  return PenilaianTugasBelajar.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    periode: raw.periode,
    totalPoin: raw.totalPoin,
    jenjangTujuan: raw.jenjangTujuan,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPenilaianTugasBelajarRepository
  implements IPenilaianTugasBelajarRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<PenilaianTugasBelajar | null> {
    const raw = await this.prisma.penilaianTugasBelajar.findUnique({
      where: { id },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: PenilaianTugasBelajarFilter
  ): Promise<{ data: PenilaianTugasBelajar[]; total: number }> {
    const { pegawaiId, periode, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.PenilaianTugasBelajarWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (periode) where.periode = periode;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.penilaianTugasBelajar.findMany({
        where,
        skip,
        take: limit,
        orderBy: { totalPoin: "desc" },
      });
      const total = await tx.penilaianTugasBelajar.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  /** Upsert berdasarkan kunci unik `(pegawaiId, periode)`. */
  async upsert(
    dto: SetPenilaianTugasBelajarDTO
  ): Promise<PenilaianTugasBelajar> {
    const raw = await this.prisma.penilaianTugasBelajar.upsert({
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
        jenjangTujuan: dto.jenjangTujuan,
      },
      update: {
        totalPoin: dto.totalPoin,
        jenjangTujuan: dto.jenjangTujuan,
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.penilaianTugasBelajar.delete({ where: { id } });
  }
}
