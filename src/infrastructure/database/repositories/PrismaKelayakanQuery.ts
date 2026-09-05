/**
 * Modul: PrismaKelayakanQuery
 * Tanggung jawab: Implementasi port IKelayakanQuery — query read-only
 * daftar kelayakan berperingkat.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { ModulPoin } from "@/generated/prisma/enums";
import type {
  IKelayakanQuery,
  KelayakanBarisRow,
} from "@/core/repositories/IKelayakanQuery";

export class PrismaKelayakanQuery implements IKelayakanQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findRanking(modul: ModulPoin, periode: string, unitKerjaIds?: string[]) {
    const includePegawai = {
      pegawai: {
        select: {
          namaLengkap: true,
          nip: true,
          jabatan: true,
          unitKerja: { select: { name: true } },
        },
      },
    } as const;
    const pegawaiScope = unitKerjaIds
      ? { pegawai: { unitKerjaId: { in: unitKerjaIds } } }
      : {};

    if (modul === ModulPoin.MUTASI) {
      const rows = await this.prisma.penilaianMutasi.findMany({
        where: { periode, ...pegawaiScope },
        orderBy: [
          { totalPoin: "desc" },
          { pegawai: { namaLengkap: "asc" } },
        ],
        include: includePegawai,
      });
      return rows.map<KelayakanBarisRow>((r) => ({
        pegawaiId: r.pegawaiId,
        namaLengkap: r.pegawai.namaLengkap,
        nip: r.pegawai.nip,
        jabatan: r.pegawai.jabatan,
        unitKerjaNama: r.pegawai.unitKerja.name,
        totalPoin: r.totalPoin,
        keterangan: r.jenisMutasi,
      }));
    }

    const rows = await this.prisma.penilaianTugasBelajar.findMany({
      where: { periode, ...pegawaiScope },
      orderBy: [
        { totalPoin: "desc" },
        { pegawai: { namaLengkap: "asc" } },
      ],
      include: includePegawai,
    });
    return rows.map<KelayakanBarisRow>((r) => ({
      pegawaiId: r.pegawaiId,
      namaLengkap: r.pegawai.namaLengkap,
      nip: r.pegawai.nip,
      jabatan: r.pegawai.jabatan,
      unitKerjaNama: r.pegawai.unitKerja.name,
      totalPoin: r.totalPoin,
      keterangan: r.jenjangTujuan,
    }));
  }

  async listPeriodePenilaian(unitKerjaIds?: string[]): Promise<string[]> {
    const pegawaiScope = unitKerjaIds
      ? { pegawai: { unitKerjaId: { in: unitKerjaIds } } }
      : {};
    const [pm, ptb] = await Promise.all([
      this.prisma.penilaianMutasi.findMany({
        where: { ...pegawaiScope },
        distinct: ["periode"],
        select: { periode: true },
      }),
      this.prisma.penilaianTugasBelajar.findMany({
        where: { ...pegawaiScope },
        distinct: ["periode"],
        select: { periode: true },
      }),
    ]);
    return [...new Set([...pm, ...ptb].map((x) => x.periode))].sort((a, b) =>
      b.localeCompare(a)
    );
  }
}
