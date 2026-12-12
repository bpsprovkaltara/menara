import { randomUUID } from "crypto";
import {
  IAkBulananRepository,
  AkBulananFilter,
  UpsertAkBulananDTO,
} from "@/core/repositories/IAkBulananRepository";
import { AkBulanan } from "@/core/entities/AkBulanan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { paginate } from "@/infrastructure/database/prisma/paginate";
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
    const { pegawaiId, tahun, bulan, page, limit = 100 } = filter;

    const where: Prisma.AkBulananWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (tahun) where.tahun = tahun;
    if (bulan) where.bulan = bulan;

    const { rows, total } = await paginate(
      this.prisma,
      (tx) => tx.akBulanan,
      {
        page,
        limit,
        where,
        orderBy: [{ tahun: "desc" }, { bulan: "asc" }],
        isolationLevel: "RepeatableRead",
      }
    );

    return { data: rows.map(mapToEntity), total };
  }

  /** Upsert berdasarkan kunci unik `(pegawaiId, tahun, bulan)`. */
  async upsert(dto: UpsertAkBulananDTO): Promise<AkBulanan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.akBulanan.upsert({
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
      })
    );
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.akBulanan.delete({ where: { id } })
    );
  }
}
