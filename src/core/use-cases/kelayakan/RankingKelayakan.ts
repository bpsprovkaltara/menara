import { PrismaClient, ModulPoin } from "@/generated/prisma/client";

export interface RankingBaris {
  rank: number;
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  unitKerja: string;
  totalPoin: number;
  /** jenisMutasi (MUTASI) atau jenjangTujuan (TBIB). */
  keterangan: string | null;
}

export interface RankingKelayakanResult {
  modul: ModulPoin;
  periode: string;
  baris: RankingBaris[];
}

/**
 * Daftar kelayakan berperingkat untuk satu modul (Mutasi / Tugas Belajar)
 * pada satu periode — total poin tertinggi di atas. Membantu pimpinan
 * memprioritaskan usulan.
 */
export class RankingKelayakan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    modul: ModulPoin,
    periode: string
  ): Promise<RankingKelayakanResult> {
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

    let baris: RankingBaris[];

    if (modul === ModulPoin.MUTASI) {
      const rows = await this.prisma.penilaianMutasi.findMany({
        where: { periode },
        orderBy: [
          { totalPoin: "desc" },
          { pegawai: { namaLengkap: "asc" } },
        ],
        include: includePegawai,
      });
      baris = rows.map((r, i) => ({
        rank: i + 1,
        pegawaiId: r.pegawaiId,
        namaLengkap: r.pegawai.namaLengkap,
        nip: r.pegawai.nip,
        jabatan: r.pegawai.jabatan,
        unitKerja: r.pegawai.unitKerja.name,
        totalPoin: r.totalPoin,
        keterangan: r.jenisMutasi,
      }));
    } else {
      const rows = await this.prisma.penilaianTugasBelajar.findMany({
        where: { periode },
        orderBy: [
          { totalPoin: "desc" },
          { pegawai: { namaLengkap: "asc" } },
        ],
        include: includePegawai,
      });
      baris = rows.map((r, i) => ({
        rank: i + 1,
        pegawaiId: r.pegawaiId,
        namaLengkap: r.pegawai.namaLengkap,
        nip: r.pegawai.nip,
        jabatan: r.pegawai.jabatan,
        unitKerja: r.pegawai.unitKerja.name,
        totalPoin: r.totalPoin,
        keterangan: r.jenjangTujuan,
      }));
    }

    return { modul, periode, baris };
  }
}
