import { randomUUID } from "crypto";
import {
  IAkBulananRepository,
  AkBulananFilter,
  UpsertAkBulananDTO,
} from "@/core/repositories/IAkBulananRepository";
import { AkBulanan } from "@/core/entities/AkBulanan";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `ak_bulanan` yang dikembalikan Prisma. */
type AkBulananRow = Awaited<
  ReturnType<PrismaClient["akBulanan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: AkBulananRow): AkBulanan {
  return AkBulanan.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    tahun: raw.tahun,
    bulan: raw.bulan,
    predikatSkpId: raw.predikatSkpId,
    akManual: raw.akManual,
    akFinal: raw.akFinal,
    sumberAk: raw.sumberAk,
    catatan: raw.catatan,
    createdBy: raw.createdBy,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaAkBulananRepository implements IAkBulananRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<AkBulanan | null> {
    const raw = await this.prisma.akBulanan.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: AkBulananFilter
  ): Promise<{ data: AkBulanan[]; total: number }> {
    const { pegawaiId, tahun, bulan, page = 1, limit = 100 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.AkBulananWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (tahun) where.tahun = tahun;
    if (bulan) where.bulan = bulan;

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.akBulanan.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ tahun: "desc" }, { bulan: "asc" }],
      });
      const total = await tx.akBulanan.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  /** Upsert berdasarkan kunci unik `(pegawaiId, tahun, bulan)`. */
  async upsert(dto: UpsertAkBulananDTO): Promise<AkBulanan> {
    const raw = await this.prisma.akBulanan.upsert({
      where: {
        pegawaiId_tahun_bulan: {
          pegawaiId: dto.pegawaiId,
          tahun: dto.tahun,
          bulan: dto.bulan,
        },
      },
      create: {
        id: randomUUID(),
        pegawaiId: dto.pegawaiId,
        tahun: dto.tahun,
        bulan: dto.bulan,
        predikatSkpId: dto.predikatSkpId,
        akManual: dto.akManual,
        akFinal: dto.akFinal,
        sumberAk: dto.sumberAk,
        catatan: dto.catatan,
        createdBy: dto.createdBy,
      },
      update: {
        predikatSkpId: dto.predikatSkpId,
        akManual: dto.akManual,
        akFinal: dto.akFinal,
        sumberAk: dto.sumberAk,
        catatan: dto.catatan,
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.akBulanan.delete({ where: { id } });
  }
}
