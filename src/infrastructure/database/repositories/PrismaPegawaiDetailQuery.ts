/**
 * Modul: PrismaPegawaiDetailQuery
 * Tanggung jawab: Implementasi port IPegawaiDetailQuery — tiga bacaan
 * halaman detail pegawai (profil + relasi bernama + akun, riwayat jabatan
 * terpaginasi + count) dalam satu findDetail.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IPegawaiDetailQuery,
  PegawaiDetailData,
} from "@/core/repositories/IPegawaiDetailQuery";
import { mapToEntity } from "./PrismaPegawaiRepository";

export class PrismaPegawaiDetailQuery implements IPegawaiDetailQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findDetail(input: {
    id: string;
    riwayatSkip: number;
    riwayatTake: number;
  }): Promise<PegawaiDetailData | null> {
    const [row, riwayatRows, totalRiwayat] =
      await Promise.all([
        this.prisma.pegawai.findFirst({
          where: { id: input.id, deletedAt: null },
          include: {
            unitKerja: { select: { name: true } },
            jenjangJabatan: { select: { nama: true } },
            atasan: { select: { id: true, namaLengkap: true } },
            userAkun: {
              where: { deletedAt: null },
              select: {
                id: true,
                email: true,
                name: true,
                isActive: true,
                activeRole: true,
                roles: { select: { role: true } },
              },
            },
          },
        }),
        this.prisma.riwayatJabatan.findMany({
          where: { pegawaiId: input.id },
          orderBy: { tglMulai: "desc" },
          include: { unitKerja: { select: { name: true } } },
          skip: input.riwayatSkip,
          take: input.riwayatTake,
        }),
        this.prisma.riwayatJabatan.count({ where: { pegawaiId: input.id } }),
      ]);

    if (!row) return null;

    return {
      pegawai: mapToEntity(row),
      unitKerjaNama: row.unitKerja.name,
      jenjangNama: row.jenjangJabatan?.nama ?? null,
      atasan: row.atasan,
      userAkun: row.userAkun,
      riwayatJabatan: riwayatRows.map((r) => ({
        id: r.id,
        jabatan: r.jabatan,
        tglMulai: r.tglMulai,
        tglSelesai: r.tglSelesai,
        unitKerjaNama: r.unitKerja.name,
      })),
      totalRiwayatJabatan: totalRiwayat,
    };
  }
}
