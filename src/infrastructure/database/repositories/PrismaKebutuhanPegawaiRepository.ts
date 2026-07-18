import { randomUUID } from "crypto";
import {
  IKebutuhanPegawaiRepository,
  KebutuhanPegawaiFilter,
  SetKebutuhanPegawaiDTO,
} from "@/core/repositories/IKebutuhanPegawaiRepository";
import { KebutuhanPegawai } from "@/core/entities/KebutuhanPegawai";
import { Prisma } from "@/generated/prisma/client";
import type { PrismaClient } from "@/generated/prisma/client";

/** Baris `kebutuhan_pegawai` beserta rincian per jenjang. */
type KebutuhanRow = Prisma.KebutuhanPegawaiGetPayload<{
  include: { detail: true };
}>;

function mapToEntity(raw: KebutuhanRow): KebutuhanPegawai {
  return KebutuhanPegawai.reconstitute({
    id: raw.id,
    formasiJabatanId: raw.formasiJabatanId,
    tahun: raw.tahun,
    kebutuhan: raw.kebutuhan,
    existing: raw.existing,
    detail: raw.detail.map((d) => ({
      id: d.id,
      jenjangJabatanId: d.jenjangJabatanId,
      jumlah: d.jumlah,
    })),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaKebutuhanPegawaiRepository
  implements IKebutuhanPegawaiRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<KebutuhanPegawai | null> {
    const raw = await this.prisma.kebutuhanPegawai.findUnique({
      where: { id },
      include: { detail: true },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: KebutuhanPegawaiFilter
  ): Promise<{ data: KebutuhanPegawai[]; total: number }> {
    const { formasiJabatanId, satkerId, tahun, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: Prisma.KebutuhanPegawaiWhereInput = {};
    if (formasiJabatanId) where.formasiJabatanId = formasiJabatanId;
    if (tahun) where.tahun = tahun;
    if (satkerId) {
      where.formasiJabatan = { satkerId, deletedAt: null };
    } else {
      where.formasiJabatan = { deletedAt: null };
    }

    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.kebutuhanPegawai.findMany({
        where,
        include: { detail: true },
        skip,
        take: limit,
        orderBy: [{ tahun: "desc" }, { createdAt: "asc" }],
      });
      const total = await tx.kebutuhanPegawai.count({ where });
      return [data, total] as const;
    }, { isolationLevel: "RepeatableRead" });

    return { data: data.map(mapToEntity), total };
  }

  /**
   * Tulis kebutuhan tahunan secara atomik: upsert baris induk lalu ganti
   * seluruh rincian per jenjang. Transaksi menjamin induk & rincian
   * tidak pernah tersimpan setengah-setengah.
   */
  async upsert(dto: SetKebutuhanPegawaiDTO): Promise<KebutuhanPegawai> {
    const raw = await this.prisma.$transaction(async (tx) => {
      const induk = await tx.kebutuhanPegawai.upsert({
        where: {
          formasiJabatanId_tahun: {
            formasiJabatanId: dto.formasiJabatanId,
            tahun: dto.tahun,
          },
        },
        create: {
          id: randomUUID(),
          formasiJabatanId: dto.formasiJabatanId,
          tahun: dto.tahun,
          kebutuhan: dto.kebutuhan,
          existing: dto.existing,
        },
        update: { kebutuhan: dto.kebutuhan, existing: dto.existing },
      });

      await tx.kebutuhanPegawaiDetail.deleteMany({
        where: { kebutuhanPegawaiId: induk.id },
      });
      if (dto.detail.length > 0) {
        await tx.kebutuhanPegawaiDetail.createMany({
          data: dto.detail.map((d) => ({
            id: randomUUID(),
            kebutuhanPegawaiId: induk.id,
            jenjangJabatanId: d.jenjangJabatanId,
            jumlah: d.jumlah,
          })),
        });
      }

      return tx.kebutuhanPegawai.findUniqueOrThrow({
        where: { id: induk.id },
        include: { detail: true },
      });
    });

    return mapToEntity(raw);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.kebutuhanPegawai.delete({ where: { id } });
  }
}
