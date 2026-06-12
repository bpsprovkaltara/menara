import { randomUUID } from "crypto";
import {
  ISkpTahunanRepository,
  SkpTahunanFilter,
  SetSkpTahunanDTO,
} from "@/core/repositories/ISkpTahunanRepository";
import { SkpTahunan } from "@/core/entities/SkpTahunan";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `skp_tahunan` yang dikembalikan Prisma. */
type SkpTahunanRow = Awaited<
  ReturnType<PrismaClient["skpTahunan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: SkpTahunanRow): SkpTahunan {
  return SkpTahunan.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    tahun: raw.tahun,
    predikatSkpId: raw.predikatSkpId,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaSkpTahunanRepository implements ISkpTahunanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<SkpTahunan | null> {
    const raw = await this.prisma.skpTahunan.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: SkpTahunanFilter
  ): Promise<{ data: SkpTahunan[]; total: number }> {
    const { pegawaiId, tahun, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.SkpTahunanWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (tahun) where.tahun = tahun;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.skpTahunan.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ tahun: "desc" }, { createdAt: "asc" }],
      }),
      this.prisma.skpTahunan.count({ where }),
    ]);

    return { data: data.map(mapToEntity), total };
  }

  /** Upsert berdasarkan kunci unik `(pegawaiId, tahun)`. */
  async upsert(dto: SetSkpTahunanDTO): Promise<SkpTahunan> {
    const raw = await this.prisma.skpTahunan.upsert({
      where: {
        pegawaiId_tahun: { pegawaiId: dto.pegawaiId, tahun: dto.tahun },
      },
      create: {
        id: randomUUID(),
        pegawaiId: dto.pegawaiId,
        tahun: dto.tahun,
        predikatSkpId: dto.predikatSkpId,
      },
      update: { predikatSkpId: dto.predikatSkpId },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.skpTahunan.delete({ where: { id } });
  }
}
