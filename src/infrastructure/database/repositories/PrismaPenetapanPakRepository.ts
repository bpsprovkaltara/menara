import { prisma } from "@/infrastructure/database/prisma/client";
import {
  IPenetapanPakRepository,
  PenetapanPakFilter,
  CreatePenetapanPakDTO,
  UpdatePenetapanPakDTO,
} from "@/core/repositories/IPenetapanPakRepository";
import { PenetapanPak } from "@/core/entities/PenetapanPak";
import { Prisma } from "@/generated/prisma/client";

/** Bentuk baris `penetapan_pak` yang dikembalikan Prisma. */
type PenetapanPakRow = Awaited<
  ReturnType<typeof prisma.penetapanPak.findFirstOrThrow>
>;

function mapToEntity(raw: PenetapanPakRow): PenetapanPak {
  return PenetapanPak.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    golonganId: raw.golonganId,
    tanggalPak: raw.tanggalPak,
    nilaiPakLama: raw.nilaiPakLama,
    nilaiAkIntegrasi: raw.nilaiAkIntegrasi,
    bahanDinilai: raw.bahanDinilai,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPenetapanPakRepository implements IPenetapanPakRepository {
  async findById(id: string): Promise<PenetapanPak | null> {
    const raw = await prisma.penetapanPak.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: PenetapanPakFilter
  ): Promise<{ data: PenetapanPak[]; total: number }> {
    const { pegawaiId, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.PenetapanPakWhereInput = {};
    if (pegawaiId) where.pegawaiId = pegawaiId;

    const [data, total] = await prisma.$transaction([
      prisma.penetapanPak.findMany({
        where,
        skip,
        take: limit,
        orderBy: { tanggalPak: "desc" },
      }),
      prisma.penetapanPak.count({ where }),
    ]);

    return { data: data.map(mapToEntity), total };
  }

  async create(dto: CreatePenetapanPakDTO): Promise<PenetapanPak> {
    const raw = await prisma.penetapanPak.create({ data: { ...dto } });
    return mapToEntity(raw);
  }

  async update(
    id: string,
    dto: UpdatePenetapanPakDTO
  ): Promise<PenetapanPak> {
    const raw = await prisma.penetapanPak.update({
      where: { id },
      data: {
        ...(dto.golonganId !== undefined && { golonganId: dto.golonganId }),
        ...(dto.tanggalPak !== undefined && { tanggalPak: dto.tanggalPak }),
        ...(dto.nilaiPakLama !== undefined && {
          nilaiPakLama: dto.nilaiPakLama,
        }),
        ...(dto.nilaiAkIntegrasi !== undefined && {
          nilaiAkIntegrasi: dto.nilaiAkIntegrasi,
        }),
        ...(dto.bahanDinilai !== undefined && {
          bahanDinilai: dto.bahanDinilai,
        }),
      },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await prisma.penetapanPak.delete({ where: { id } });
  }
}
