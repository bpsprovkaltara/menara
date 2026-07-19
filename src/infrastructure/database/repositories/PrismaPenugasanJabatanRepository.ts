import {
  IPenugasanJabatanRepository,
  PenugasanJabatanFilter,
  CreatePenugasanJabatanDTO,
  UpdatePenugasanJabatanDTO,
} from "@/core/repositories/IPenugasanJabatanRepository";
import { PenugasanJabatan } from "@/core/entities/PenugasanJabatan";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Bentuk baris `penugasan_jabatan` yang dikembalikan Prisma. */
type PenugasanJabatanRow = Awaited<
  ReturnType<PrismaClient["penugasanJabatan"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: PenugasanJabatanRow): PenugasanJabatan {
  return PenugasanJabatan.reconstitute({
    id: raw.id,
    formasiJabatanId: raw.formasiJabatanId,
    pegawaiId: raw.pegawaiId,
    statusPengisian: raw.statusPengisian,
    tglMulai: raw.tglMulai,
    tglSelesai: raw.tglSelesai,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPenugasanJabatanRepository
  implements IPenugasanJabatanRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<PenugasanJabatan | null> {
    const raw = await this.prisma.penugasanJabatan.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: PenugasanJabatanFilter
  ): Promise<{ data: PenugasanJabatan[]; total: number }> {
    const { formasiJabatanId, pegawaiId, aktif, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.PenugasanJabatanWhereInput = {};
    if (formasiJabatanId) where.formasiJabatanId = formasiJabatanId;
    if (pegawaiId) where.pegawaiId = pegawaiId;
    if (aktif === true) where.tglSelesai = null;
    if (aktif === false) where.tglSelesai = { not: null };

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.penugasanJabatan.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
      });
      const total = await tx.penugasanJabatan.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  async countAktifByFormasi(formasiJabatanId: string): Promise<number> {
    return this.prisma.penugasanJabatan.count({
      where: { formasiJabatanId, tglSelesai: null },
    });
  }

  async countAktifByPegawai(pegawaiId: string): Promise<number> {
    return this.prisma.penugasanJabatan.count({
      where: { pegawaiId, tglSelesai: null },
    });
  }

  async findPegawaiSummary(id: string) {
    return this.prisma.pegawai.findUnique({
      where: { id },
      select: {
        id: true,
        unitKerjaId: true,
        status: true,
        deletedAt: true,
      },
    });
  }

  async findFormasiSummary(id: string) {
    return this.prisma.formasiJabatan.findUnique({
      where: { id },
      select: {
        id: true,
        satkerId: true,
        deletedAt: true,
      },
    });
  }

  async create(dto: CreatePenugasanJabatanDTO): Promise<PenugasanJabatan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.penugasanJabatan.create({ data: { ...dto } })
    );
    return mapToEntity(raw);
  }

  async update(
    id: string,
    dto: UpdatePenugasanJabatanDTO
  ): Promise<PenugasanJabatan> {
    const raw = await this.prisma.penugasanJabatan.update({
      where: { id },
      data: {
        ...(dto.statusPengisian !== undefined && {
          statusPengisian: dto.statusPengisian,
        }),
        ...(dto.tglMulai !== undefined && { tglMulai: dto.tglMulai }),
        ...(dto.tglSelesai !== undefined && { tglSelesai: dto.tglSelesai }),
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.penugasanJabatan.delete({ where: { id } });
  }
}
