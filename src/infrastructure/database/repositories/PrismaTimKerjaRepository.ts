/**
 * Modul: Adapter Prisma — TimKerja
 * Tanggung jawab: Implementasi `ITimKerjaRepository`; mapping record → entity,
 * `findAll` menghormati scope KEPALA (`unitKerjaIds`): `[]` = scope kosong sah
 * (return rows kosong, BUKAN query tak terbatas), `undefined` = tanpa batas,
 * `[...]` = batasi ke subtree itu.
 */

import {
  type ITimKerjaRepository,
  type TimKerjaFilter,
  type CreateTimKerjaDTO,
  type UpdateTimKerjaDTO,
} from "@/core/repositories/ITimKerjaRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

type TimKerjaRow = Awaited<ReturnType<PrismaClient["timKerja"]["findFirstOrThrow"]>>;

function mapToEntity(raw: TimKerjaRow): TimKerja {
  return TimKerja.reconstitute({
    id: raw.id,
    unitKerjaId: raw.unitKerjaId,
    fungsiTimId: raw.fungsiTimId,
    nama: raw.nama,
    deskripsi: raw.deskripsi,
    kodeEksternal: raw.kodeEksternal,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaTimKerjaRepository implements ITimKerjaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string) {
    const raw = await this.prisma.timKerja.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: TimKerjaFilter,
  ): Promise<{ rows: TimKerja[]; total: number }> {
    // Scope KEPALA: [] = scope kosong sah — jangan diubah jadi query tak terbatas.
    if (filter.unitKerjaIds !== undefined && filter.unitKerjaIds.length === 0) {
      return { rows: [], total: 0 };
    }

    const where: Prisma.TimKerjaWhereInput = { deletedAt: null };

    if (filter.unitKerjaIds && filter.unitKerjaIds.length > 0) {
      where.unitKerjaId = { in: filter.unitKerjaIds };
    } else if (filter.unitKerjaId) {
      where.unitKerjaId = filter.unitKerjaId;
    }
    if (filter.fungsiTimId) where.fungsiTimId = filter.fungsiTimId;
    if (filter.search) {
      where.OR = [
        { nama: { contains: filter.search, mode: "insensitive" } },
        { kodeEksternal: { contains: filter.search, mode: "insensitive" } },
      ];
    }

    const [rows, total] = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.timKerja.findMany({
        where,
        skip: filter.skip,
        take: filter.take,
        orderBy: [{ nama: "asc" }],
      });
      const total = await tx.timKerja.count({ where });
      return [rows, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { rows: rows.map(mapToEntity), total };
  }

  async create(dto: CreateTimKerjaDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.timKerja.create({
        data: {
          unitKerjaId: dto.unitKerjaId,
          fungsiTimId: dto.fungsiTimId,
          nama: dto.nama ?? "",
          deskripsi: dto.deskripsi ?? null,
        },
      }),
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateTimKerjaDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.timKerja.update({
        where: { id },
        data: {
          ...(dto.nama !== undefined && { nama: dto.nama }),
          ...(dto.deskripsi !== undefined && { deskripsi: dto.deskripsi }),
        },
      }),
    );
    return mapToEntity(raw);
  }

  async softDelete(id: string) {
    await this.prisma.timKerja.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async countAnggotaAktif(timKerjaId: string) {
    const rows = await this.prisma.keanggotaanTim.groupBy({
      by: ["jenis"],
      where: {
        timKerjaId,
        tglSelesai: null,
        pegawai: { deletedAt: null },
      },
      _count: { _all: true },
    });
    const byJenis = new Map(rows.map((r) => [r.jenis, r._count._all] as const));
    const primary = byJenis.get("PRIMARY") ?? 0;
    const secondary = byJenis.get("SECONDARY") ?? 0;
    return { total: primary + secondary, primary, secondary };
  }
}
