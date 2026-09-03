import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import type {
  IKesehatanDataPegawaiQuery,
  KesehatanDataPegawaiQueryFilter,
  PegawaiHealthRow,
} from "@/core/repositories/IKesehatanDataPegawaiQuery";

/**
 * Implementasi Prisma dari port pembacaan kesehatan data pegawai.
 * Pemetaan where/include ada di sini — core hanya menerima baris siap pakai.
 */
export class PrismaKesehatanDataPegawaiQuery
  implements IKesehatanDataPegawaiQuery
{
  constructor(private readonly prisma: PrismaClient) {}

  async findHealthRows(
    filter: KesehatanDataPegawaiQueryFilter
  ): Promise<PegawaiHealthRow[]> {
    const where: Prisma.PegawaiWhereInput = {
      deletedAt: null,
      status: StatusPegawai.AKTIF,
      ...(filter.satkerId ? { unitKerjaId: filter.satkerId } : {}),
      ...(filter.search
        ? {
            OR: [
              { namaLengkap: { contains: filter.search, mode: "insensitive" } },
              { nip: { contains: filter.search, mode: "insensitive" } },
              { jabatan: { contains: filter.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    return this.prisma.pegawai.findMany({
      where,
      include: {
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
        golonganRef: { select: { kode: true } },
        profilPengembangan: { select: { id: true } },
        userAkun: { select: { id: true, isActive: true, deletedAt: true } },
        _count: {
          select: {
            penetapanPak: true,
            akBulanan: { where: { tahun: filter.tahun } },
          },
        },
      },
      orderBy: { namaLengkap: "asc" },
    });
  }
}
