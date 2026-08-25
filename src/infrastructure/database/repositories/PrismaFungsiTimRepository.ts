/**
 * Modul: Adapter Prisma — FungsiTim
 * Tanggung jawab: Implementasi `IFungsiTimRepository`; mapping record Prisma
 * → entity, mutasi dibungkus `withPrismaErrorMapping` (unique violation dari
 * partial index `fungsi_tim_kode_key` → ConflictError).
 */

import {
  type IFungsiTimRepository,
  type CreateFungsiTimDTO,
  type UpdateFungsiTimDTO,
} from "@/core/repositories/IFungsiTimRepository";
import { FungsiTim } from "@/core/entities/FungsiTim";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import type { PrismaClient } from "@/generated/prisma/client";

type FungsiTimRow = Awaited<ReturnType<PrismaClient["fungsiTim"]["findFirstOrThrow"]>>;

function mapToEntity(raw: FungsiTimRow): FungsiTim {
  return FungsiTim.reconstitute({
    id: raw.id,
    kode: raw.kode,
    nama: raw.nama,
    deskripsi: raw.deskripsi,
    sortOrder: raw.sortOrder,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaFungsiTimRepository implements IFungsiTimRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string) {
    const raw = await this.prisma.fungsiTim.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByKode(kode: string) {
    const raw = await this.prisma.fungsiTim.findFirst({
      where: { kode, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async list(filter?: { search?: string }) {
    const where: { deletedAt: null; OR?: Array<Record<string, unknown>> } = {
      deletedAt: null,
    };
    if (filter?.search) {
      where.OR = [
        { kode: { contains: filter.search, mode: "insensitive" } },
        { nama: { contains: filter.search, mode: "insensitive" } },
      ];
    }
    const rows = await this.prisma.fungsiTim.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { kode: "asc" }],
    });
    return rows.map(mapToEntity);
  }

  async create(dto: CreateFungsiTimDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.fungsiTim.create({
        data: {
          kode: dto.kode,
          nama: dto.nama,
          deskripsi: dto.deskripsi ?? null,
          sortOrder: dto.sortOrder ?? 65535,
        },
      }),
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateFungsiTimDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.fungsiTim.update({
        where: { id },
        data: {
          ...(dto.nama !== undefined && { nama: dto.nama }),
          ...(dto.deskripsi !== undefined && { deskripsi: dto.deskripsi }),
          ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
        },
      }),
    );
    return mapToEntity(raw);
  }

  async softDelete(id: string) {
    await this.prisma.fungsiTim.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async countTimAktif(fungsiTimId: string) {
    return this.prisma.timKerja.count({
      where: { fungsiTimId, deletedAt: null },
    });
  }
}
