/**
 * Modul: Adapter Prisma — JabatanPenugasan
 * Tanggung jawab: Implementasi `IJabatanPenugasanRepository`; mapping record Prisma
 * → entity, mutasi dibungkus `withPrismaErrorMapping` (unique violation dari
 * partial index `jabatan_penugasan_kode_key` → ConflictError).
 */

import {
  type IJabatanPenugasanRepository,
  type CreateJabatanPenugasanDTO,
  type UpdateJabatanPenugasanDTO,
} from "@/core/repositories/IJabatanPenugasanRepository";
import { JabatanPenugasan } from "@/core/entities/JabatanPenugasan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

type JabatanPenugasanRow = Awaited<
  ReturnType<PrismaClient["jabatanPenugasan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: JabatanPenugasanRow): JabatanPenugasan {
  return JabatanPenugasan.reconstitute({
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

export class PrismaJabatanPenugasanRepository implements IJabatanPenugasanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string) {
    const raw = await this.prisma.jabatanPenugasan.findFirst({
      where: { id, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByKode(kode: string) {
    const raw = await this.prisma.jabatanPenugasan.findFirst({
      where: { kode, deletedAt: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async list(filter?: { search?: string }) {
    const where: Prisma.JabatanPenugasanWhereInput = { deletedAt: null };
    if (filter?.search) {
      where.OR = [
        { kode: { contains: filter.search, mode: "insensitive" } },
        { nama: { contains: filter.search, mode: "insensitive" } },
      ];
    }
    const rows = await this.prisma.jabatanPenugasan.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { kode: "asc" }],
    });
    return rows.map(mapToEntity);
  }

  async create(dto: CreateJabatanPenugasanDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.jabatanPenugasan.create({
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

  async update(id: string, dto: UpdateJabatanPenugasanDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.jabatanPenugasan.update({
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
    await this.prisma.jabatanPenugasan.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  async countSlotAktif(jabatanPenugasanId: string) {
    return this.prisma.timJabatanPenugasan.count({
      where: { jabatanPenugasanId, tim: { deletedAt: null } },
    });
  }
}
