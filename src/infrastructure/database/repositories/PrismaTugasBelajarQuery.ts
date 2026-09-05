/**
 * Modul: PrismaTugasBelajarQuery
 * Tanggung jawab: Implementasi port ITugasBelajarQuery — query read-only
 * untuk skoring kelayakan tugas belajar.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { ModulPoin } from "@/generated/prisma/enums";
import type { ITugasBelajarQuery } from "@/core/repositories/ITugasBelajarQuery";

export class PrismaTugasBelajarQuery implements ITugasBelajarQuery {
  constructor(private readonly prisma: PrismaClient) {}

  findPegawaiAktifDenganProfil(pegawaiId: string) {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: {
        profilPengembangan: {
          select: {
            pengalamanKetuaTim: true,
            pengelolaAnggaran: true,
            agenPerubahan: true,
            statusIst: true,
          },
        },
      },
    });
  }

  findParameterPoinTbib() {
    return this.prisma.parameterPoin.findMany({
      where: { modul: ModulPoin.TBIB },
    });
  }

  async findPegawaiAktifIds() {
    const rows = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }
}
