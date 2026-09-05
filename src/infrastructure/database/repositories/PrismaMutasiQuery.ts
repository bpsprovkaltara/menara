/**
 * Modul: Implementasi Prisma IMutasiQuery.
 * Tanggung jawab: Query baca untuk skoring mutasi — pegawai + profil,
 * parameter poin modul MUTASI, dan id pegawai aktif.
 */

import { ModulPoin } from "@/generated/prisma/enums";
import type { PrismaClient } from "@/generated/prisma/client";
import type { IMutasiQuery } from "@/core/repositories/IMutasiQuery";

export class PrismaMutasiQuery implements IMutasiQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findPegawaiUntukSkoring(pegawaiId: string) {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: {
        tmtCpns: true,
        profilPengembangan: {
          select: { statusPasangan: true, statusOrangTua: true },
        },
      },
    });
    if (!pegawai) return null;
    return {
      tmtCpns: pegawai.tmtCpns,
      statusPasangan: pegawai.profilPengembangan?.statusPasangan ?? null,
      statusOrangTua: pegawai.profilPengembangan?.statusOrangTua ?? null,
    };
  }

  async findParameterPoinMutasi() {
    return this.prisma.parameterPoin.findMany({
      where: { modul: ModulPoin.MUTASI },
      select: { kriteria: true, label: true, nilaiMin: true, nilaiMax: true, poin: true },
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
