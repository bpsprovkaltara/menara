import { randomUUID } from "crypto";
import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IPeriodeKenaikanPangkatRepository,
  PeriodeKenaikanPangkatFilter,
  UpsertPeriodeKenaikanPangkatDTO,
} from "@/core/repositories/IPeriodeKenaikanPangkatRepository";
import { PeriodeKenaikanPangkat } from "@/core/entities/PeriodeKenaikanPangkat";

function mapToEntity(raw: {
  id: string;
  tahun: number;
  nama: string;
  tanggalEfektif: Date;
  aktif: boolean;
  catatan: string | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}): PeriodeKenaikanPangkat {
  return PeriodeKenaikanPangkat.reconstitute({
    id: raw.id,
    tahun: raw.tahun,
    nama: raw.nama,
    tanggalEfektif: raw.tanggalEfektif,
    aktif: raw.aktif,
    catatan: raw.catatan,
    createdBy: raw.createdBy,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaPeriodeKenaikanPangkatRepository
  implements IPeriodeKenaikanPangkatRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(filter: PeriodeKenaikanPangkatFilter): Promise<PeriodeKenaikanPangkat[]> {
    const rows = await this.prisma.periodeKenaikanPangkat.findMany({
      where: {
        ...(filter.tahun !== undefined && { tahun: filter.tahun }),
        ...(filter.aktif !== undefined && { aktif: filter.aktif }),
      },
      orderBy: { tanggalEfektif: "asc" },
    });
    return rows.map(mapToEntity);
  }

  async findById(id: string): Promise<PeriodeKenaikanPangkat | null> {
    const raw = await this.prisma.periodeKenaikanPangkat.findUnique({ where: { id } });
    return raw ? mapToEntity(raw) : null;
  }

  async save(dto: UpsertPeriodeKenaikanPangkatDTO): Promise<PeriodeKenaikanPangkat> {
    const data = {
      tahun: dto.tahun,
      nama: dto.nama,
      tanggalEfektif: dto.tanggalEfektif,
      aktif: dto.aktif,
      catatan: dto.catatan,
      createdBy: dto.createdBy,
    };
    if (dto.id) {
      const raw = await this.prisma.periodeKenaikanPangkat.update({
        where: { id: dto.id },
        data,
      });
      return mapToEntity(raw);
    }
    const raw = await this.prisma.periodeKenaikanPangkat.create({
      data: { id: randomUUID(), ...data },
    });
    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.periodeKenaikanPangkat.delete({ where: { id } });
  }
}
