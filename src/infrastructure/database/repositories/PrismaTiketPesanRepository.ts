import {
  ITiketPesanRepository,
  CreateTiketPesanDTO,
} from "@/core/repositories/ITiketPesanRepository";
import { TiketPesan } from "@/core/entities/TiketPesan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import type { PrismaClient } from "@/generated/prisma/client";

function mapToEntity(raw: {
  id: string;
  tiketId: string;
  pengirimId: string;
  isi: string;
  createdAt: Date;
}): TiketPesan {
  return TiketPesan.reconstitute({
    id: raw.id,
    tiketId: raw.tiketId,
    pengirimId: raw.pengirimId,
    isi: raw.isi,
    createdAt: raw.createdAt,
  });
}

export class PrismaTiketPesanRepository implements ITiketPesanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByTiketId(tiketId: string): Promise<TiketPesan[]> {
    const rows = await this.prisma.tiketPesan.findMany({
      where: { tiketId },
      orderBy: { createdAt: "asc" },
    });
    return rows.map(mapToEntity);
  }

  async create(dto: CreateTiketPesanDTO): Promise<TiketPesan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.tiketPesan.create({
        data: {
          id: dto.id,
          tiketId: dto.tiketId,
          pengirimId: dto.pengirimId,
          isi: dto.isi,
        },
      })
    );
    return mapToEntity(raw);
  }
}
