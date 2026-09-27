/**
 * Modul: Adapter Prisma — TimKerja
 * Tanggung jawab: Implementasi `ITimKerjaRepository`; mapping record → entity,
 * `findAll` menghormati scope KEPALA (`unitKerjaIds`): `[]` = scope kosong sah
 * (return rows kosong, BUKAN query tak terbatas), `undefined` = tanpa batas,
 * `[...]` = filter definisi yang cakupannya memuat jenis satker di subtree.
 */

import {
  type ITimKerjaRepository,
  type TimKerjaFilter,
  type CreateTimKerjaDTO,
  type UpdateTimKerjaDTO,
} from "@/core/repositories/ITimKerjaRepository";
import { TimKerja } from "@/core/entities/TimKerja";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import {
  jenisSatkerDariUnitIds,
  naikkanKeSatker,
} from "@/shared/lib/satker-tim";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";

const SLOT_INCLUDE = {
  slot: { select: { jabatanPenugasanId: true } },
} as const;

type TimKerjaRow = Prisma.TimKerjaGetPayload<{ include: typeof SLOT_INCLUDE }>;

function mapToEntity(raw: TimKerjaRow): TimKerja {
  return TimKerja.reconstitute({
    id: raw.id,
    fungsiTimId: raw.fungsiTimId,
    nama: raw.nama,
    deskripsi: raw.deskripsi,
    kodeEksternal: raw.kodeEksternal,
    jabatanKetuaId: raw.jabatanKetuaId,
    berlakuPadaJenisSatker: raw.berlakuPadaJenisSatker,
    jabatanPenugasanIds: raw.slot.map((s) => s.jabatanPenugasanId),
    tglMulai: raw.tglMulai,
    tglSelesai: raw.tglSelesai,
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
      include: SLOT_INCLUDE,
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

    const needsSatkerLookup =
      Boolean(filter.unitKerjaIds && filter.unitKerjaIds.length > 0) ||
      Boolean(filter.unitKerjaId);

    const units = needsSatkerLookup
      ? await this.prisma.unitKerja.findMany({
          where: { deletedAt: null },
          select: { id: true, parentId: true, jenisSatker: true },
        })
      : [];

    const where: Prisma.TimKerjaWhereInput = { deletedAt: null };
    const cakupan: Prisma.TimKerjaWhereInput[] = [];

    if (filter.unitKerjaIds && filter.unitKerjaIds.length > 0) {
      const jenisSet = jenisSatkerDariUnitIds(units, filter.unitKerjaIds);
      if (jenisSet.size === 0) {
        return { rows: [], total: 0 };
      }
      cakupan.push({ berlakuPadaJenisSatker: { hasSome: [...jenisSet] } });
    }

    if (filter.unitKerjaId) {
      const satker = naikkanKeSatker(units, filter.unitKerjaId);
      if (!satker) {
        return { rows: [], total: 0 };
      }
      cakupan.push({ berlakuPadaJenisSatker: { has: satker.jenisSatker } });
    }

    if (filter.jenisSatker) {
      cakupan.push({ berlakuPadaJenisSatker: { has: filter.jenisSatker } });
    }

    if (cakupan.length === 1) {
      Object.assign(where, cakupan[0]);
    } else if (cakupan.length > 1) {
      where.AND = cakupan;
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
        include: SLOT_INCLUDE,
      });
      const total = await tx.timKerja.count({ where });
      return [rows, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { rows: rows.map(mapToEntity), total };
  }

  async create(dto: CreateTimKerjaDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await tx.timKerja.create({
          data: {
            fungsiTimId: dto.fungsiTimId ?? null,
            nama: dto.nama,
            deskripsi: dto.deskripsi ?? null,
            berlakuPadaJenisSatker: dto.berlakuPadaJenisSatker,
            tglMulai: dto.tglMulai ?? null,
            tglSelesai: dto.tglSelesai ?? null,
          },
        });
        if (dto.jabatanPenugasanIds.length > 0) {
          await tx.timJabatanPenugasan.createMany({
            data: dto.jabatanPenugasanIds.map((jabatanPenugasanId) => ({
              timKerjaId: created.id,
              jabatanPenugasanId,
            })),
          });
        }
        return tx.timKerja.findFirstOrThrow({
          where: { id: created.id },
          include: SLOT_INCLUDE,
        });
      }),
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateTimKerjaDTO) {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.timKerja.update({
          where: { id },
          data: {
            ...(dto.nama !== undefined && { nama: dto.nama }),
            ...(dto.deskripsi !== undefined && { deskripsi: dto.deskripsi }),
            ...(dto.berlakuPadaJenisSatker !== undefined && {
              berlakuPadaJenisSatker: dto.berlakuPadaJenisSatker,
            }),
            ...(dto.tglMulai !== undefined && { tglMulai: dto.tglMulai }),
            ...(dto.tglSelesai !== undefined && { tglSelesai: dto.tglSelesai }),
          },
        });
        if (dto.jabatanPenugasanIds !== undefined) {
          await tx.timJabatanPenugasan.deleteMany({
            where: {
              timKerjaId: id,
              ...(dto.jabatanPenugasanIds.length > 0
                ? { jabatanPenugasanId: { notIn: dto.jabatanPenugasanIds } }
                : {}),
            },
          });
          if (dto.jabatanPenugasanIds.length > 0) {
            await tx.timJabatanPenugasan.createMany({
              data: dto.jabatanPenugasanIds.map((jabatanPenugasanId) => ({
                timKerjaId: id,
                jabatanPenugasanId,
              })),
              skipDuplicates: true,
            });
          }
        }
        return tx.timKerja.findFirstOrThrow({
          where: { id },
          include: SLOT_INCLUDE,
        });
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
    return this.prisma.keanggotaanTim.count({
      where: { timKerjaId, tglSelesai: null },
    });
  }

  async countAnggotaAktifPerSlot(timKerjaId: string, jabatanPenugasanId: string) {
    return this.prisma.keanggotaanTim.count({
      where: { timKerjaId, jabatanPenugasanId, tglSelesai: null },
    });
  }
}
