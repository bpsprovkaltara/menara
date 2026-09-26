import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IRekomendasiKepalaRepository,
  RekomendasiKepalaFilter,
} from "@/core/repositories/IRekomendasiKepalaRepository";
import { RekomendasiKepala } from "@/core/entities/RekomendasiKepala";
import type { ModulPoin } from "@/generated/prisma/client";

const include = {
  pegawai: { select: { namaLengkap: true } },
  pengusul: { select: { namaLengkap: true } },
} as const;

function mapToEntity(raw: {
  id: string;
  pegawaiId: string;
  periode: string;
  modul: ModulPoin;
  pengusulId: string;
  catatan: string | null;
  createdAt: Date;
  updatedAt: Date;
  pegawai?: { namaLengkap: string } | null;
  pengusul?: { namaLengkap: string } | null;
}): RekomendasiKepala {
  return RekomendasiKepala.reconstitute({
    id: raw.id,
    pegawaiId: raw.pegawaiId,
    periode: raw.periode,
    modul: raw.modul,
    pengusulId: raw.pengusulId,
    catatan: raw.catatan,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    pegawaiNama: raw.pegawai?.namaLengkap ?? null,
    pengusulNama: raw.pengusul?.namaLengkap ?? null,
  });
}

export class PrismaRekomendasiKepalaRepository
  implements IRekomendasiKepalaRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<RekomendasiKepala | null> {
    const raw = await this.prisma.rekomendasiKepala.findFirst({
      where: { id, deletedAt: null },
      include,
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findOne(
    pegawaiId: string,
    periode: string,
    modul: ModulPoin,
    pengusulId: string
  ): Promise<RekomendasiKepala | null> {
    const raw = await this.prisma.rekomendasiKepala.findUnique({
      where: {
        pegawaiId_periode_modul_pengusulId: { pegawaiId, periode, modul, pengusulId },
        deletedAt: null,
      },
      include,
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAll(
    filter: RekomendasiKepalaFilter
  ): Promise<RekomendasiKepala[]> {
    const rows = await this.prisma.rekomendasiKepala.findMany({
      where: {
        deletedAt: null,
        ...(filter.periode && { periode: filter.periode }),
        ...(filter.modul && { modul: filter.modul }),
        ...(filter.pegawaiId && { pegawaiId: filter.pegawaiId }),
        ...(filter.unitKerjaIds && {
          pegawai: { unitKerjaId: { in: filter.unitKerjaIds } },
        }),
      },
      include,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapToEntity);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.rekomendasiKepala.delete({ where: { id } });
  }
}
