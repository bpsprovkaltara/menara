import {
  IUnitKerjaRepository,
  UnitKerjaFilter,
  CreateUnitKerjaDTO,
  UpdateUnitKerjaDTO,
  UnitKerjaDependents,
} from "@/core/repositories/IUnitKerjaRepository";
import { UnitKerja } from "@/core/entities/UnitKerja";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { paginate } from "@/infrastructure/database/prisma/paginate";
import { Prisma } from "@/generated/prisma/client";
import { ChangeAction } from "@/generated/prisma/enums";
import { lockOutbox, recordPegawaiChanges } from "@/core/services/pegawai-change-log";
import type { JenisSatker, PrismaClient } from "@/generated/prisma/client";

function mapToEntity(raw: {
  id: string;
  code: string;
  name: string;
  level: number;
  parentId: string | null;
  kepalaId: string | null;
  sortOrder: number;
  kodeBps: string | null;
  kodeOrg: string | null;
  jenisSatker: JenisSatker | null;
  wilayah: string | null;
  jabatanKepalaId: string | null;
  kotaPenetapan: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}): UnitKerja {
  return UnitKerja.reconstitute({
    id: raw.id,
    code: raw.code,
    name: raw.name,
    level: raw.level,
    parentId: raw.parentId,
    kepalaId: raw.kepalaId,
    sortOrder: raw.sortOrder,
    kodeBps: raw.kodeBps,
    kodeOrg: raw.kodeOrg,
    jenisSatker: raw.jenisSatker,
    wilayah: raw.wilayah,
    jabatanKepalaId: raw.jabatanKepalaId,
    kotaPenetapan: raw.kotaPenetapan,
    createdById: raw.createdById,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    deletedAt: raw.deletedAt,
  });
}

export class PrismaUnitKerjaRepository implements IUnitKerjaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<UnitKerja | null> {
    const raw = await this.prisma.unitKerja.findFirst({
      where: { id, deletedAt: null },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findByCode(code: string): Promise<UnitKerja | null> {
    const raw = await this.prisma.unitKerja.findFirst({
      where: { code, deletedAt: null },
    });
    if (!raw) return null;
    return mapToEntity(raw);
  }

  async findAll(filter: UnitKerjaFilter): Promise<{ data: UnitKerja[]; total: number }> {
    const { search, parentId, level, page, limit } = filter;

    const where: Prisma.UnitKerjaWhereInput = {
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
      ];
    }

    if (parentId !== undefined) {
      where.parentId = parentId;
    }

    if (level !== undefined) {
      where.level = level;
    }

    const { rows, total } = await paginate(
      this.prisma,
      (tx) => tx.unitKerja,
      {
        page,
        limit,
        where,
        orderBy: [{ level: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
        isolationLevel: "RepeatableRead",
      }
    );

    return { data: rows.map(mapToEntity), total };
  }

  async create(dto: CreateUnitKerjaDTO): Promise<UnitKerja> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.unitKerja.create({
        data: {
          id: dto.id,
          code: dto.code,
          name: dto.name,
          level: dto.level,
          parentId: dto.parentId ?? null,
          sortOrder: dto.sortOrder ?? 65535,
          kodeBps: dto.kodeBps,
          kodeOrg: dto.kodeOrg,
          jenisSatker: dto.jenisSatker,
          wilayah: dto.wilayah,
          jabatanKepalaId: dto.jabatanKepalaId,
          createdById: dto.createdById ?? null,
        },
      })
    );
    return mapToEntity(raw);
  }

  async update(id: string, dto: UpdateUnitKerjaDTO): Promise<UnitKerja> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        const sebelum = await tx.unitKerja.findUnique({
          where: { id },
          select: { code: true, name: true },
        });
        const unit = await tx.unitKerja.update({
          where: { id },
          data: {
            ...(dto.code !== undefined && { code: dto.code }),
            ...(dto.name !== undefined && { name: dto.name }),
            ...(dto.level !== undefined && { level: dto.level }),
            ...(dto.parentId !== undefined && { parentId: dto.parentId }),
            ...(dto.sortOrder !== undefined && { sortOrder: dto.sortOrder }),
            ...(dto.wilayah !== undefined && { wilayah: dto.wilayah }),
            ...(dto.jabatanKepalaId !== undefined && { jabatanKepalaId: dto.jabatanKepalaId }),
            ...(dto.kotaPenetapan !== undefined && { kotaPenetapan: dto.kotaPenetapan }),
          },
        });
        // Payload sync memuat kode dan nama unit, jadi perubahannya adalah perubahan bagi tiap pegawainya.
        if (sebelum && (sebelum.code !== unit.code || sebelum.name !== unit.name)) {
          await lockOutbox(tx);
          const pegawai = await tx.pegawai.findMany({
            where: { unitKerjaId: id, deletedAt: null },
          });
          await recordPegawaiChanges(tx, pegawai, ChangeAction.UPSERT, "crud-api");
        }
        return unit;
      })
    );
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await withPrismaErrorMapping(() =>
      this.prisma.unitKerja.update({
        where: { id },
        data: { deletedAt: new Date() },
      })
    );
  }

  async findActiveDependents(id: string): Promise<UnitKerjaDependents> {
    const [childUnit, pegawai] = await Promise.all([
      this.prisma.unitKerja.findFirst({
        where: { parentId: id, deletedAt: null },
        select: { id: true },
      }),
      this.prisma.pegawai.findFirst({
        where: { unitKerjaId: id, deletedAt: null },
        select: { id: true },
      }),
    ]);
    return { hasChildUnit: childUnit !== null, hasPegawai: pegawai !== null };
  }

  findJabatanUntukKepalaUnit(id: string) {
    return this.prisma.jabatan.findUnique({
      where: { id },
      select: { id: true, aktif: true, pimpinanUnit: true },
    });
  }
}
