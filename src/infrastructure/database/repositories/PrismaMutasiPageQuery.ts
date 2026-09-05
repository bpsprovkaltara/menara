/**
 * Modul: PrismaMutasiPageQuery
 * Tanggung jawab: Query read-only halaman mutasi (profil pengembangan &
 * penilaian) — klon perilaku query asli di page sebelum migrasi arsitektur.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IMutasiPageQuery,
  ParameterPoinLabel,
  PenilaianPeriodeRow,
  ProfilPegawaiDetail,
  ProfilPegawaiListFilter,
  ProfilPegawaiListRow,
} from "@/core/repositories/IMutasiPageQuery";

export class PrismaMutasiPageQuery implements IMutasiPageQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findProfilPegawaiPage(filter: ProfilPegawaiListFilter) {
    const where = {
      deletedAt: null,
      ...(filter.search && {
        OR: [
          { namaLengkap: { contains: filter.search, mode: "insensitive" as const } },
          { nip: { contains: filter.search, mode: "insensitive" as const } },
        ],
      }),
      ...(filter.satkerId && { unitKerjaId: filter.satkerId }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.pegawai.findMany({
        where,
        include: {
          jenjangJabatan: { select: { nama: true } },
          unitKerja: { select: { name: true } },
          profilPengembangan: { select: { id: true } },
          _count: { select: { penilaianMutasi: true, penilaianTugasBelajar: true } },
        },
        orderBy: { namaLengkap: "asc" },
        skip: (filter.page - 1) * filter.pageSize,
        take: filter.pageSize,
      }),
      this.prisma.pegawai.count({ where }),
    ]);
    return {
      rows: rows.map<ProfilPegawaiListRow>((p) => ({
        id: p.id,
        namaLengkap: p.namaLengkap,
        nip: p.nip,
        unitKerjaNama: p.unitKerja.name,
        jenjangNama: p.jenjangJabatan?.nama ?? null,
        punyaProfil: !!p.profilPengembangan,
        jumlahPenilaianMutasi: p._count.penilaianMutasi,
        jumlahPenilaianTb: p._count.penilaianTugasBelajar,
      })),
      total,
    };
  }

  async countProfilStats() {
    const [totalProfil, totalPegawai] = await Promise.all([
      this.prisma.profilPengembangan.count(),
      this.prisma.pegawai.count({ where: { deletedAt: null } }),
    ]);
    return { totalProfil, totalPegawai };
  }

  async findProfilPegawaiDetail(id: string): Promise<ProfilPegawaiDetail | null> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id, deletedAt: null },
      include: {
        profilPengembangan: true,
        unitKerja: { select: { name: true } },
        jenjangJabatan: { select: { nama: true } },
      },
    });
    if (!pegawai) return null;
    return {
      id: pegawai.id,
      namaLengkap: pegawai.namaLengkap,
      jabatan: pegawai.jabatan,
      jenisJabatan: pegawai.jenisJabatan,
      unitKerjaNama: pegawai.unitKerja.name,
      jenjangNama: pegawai.jenjangJabatan?.nama ?? null,
      profil: pegawai.profilPengembangan
        ? {
            statusPasangan: pegawai.profilPengembangan.statusPasangan,
            statusOrangTua: pegawai.profilPengembangan.statusOrangTua,
            pengalamanKetuaTim: pegawai.profilPengembangan.pengalamanKetuaTim,
            pengelolaAnggaran: pegawai.profilPengembangan.pengelolaAnggaran,
            agenPerubahan: pegawai.profilPengembangan.agenPerubahan,
            statusIst: pegawai.profilPengembangan.statusIst,
            statusTbIb: pegawai.profilPengembangan.statusTbIb,
          }
        : null,
    };
  }

  async findPenilaianMutasiPaged(pegawaiId: string, skip: number, take: number) {
    const [rows, total] = await Promise.all([
      this.prisma.penilaianMutasi.findMany({
        where: { pegawaiId },
        orderBy: { periode: "desc" },
        skip,
        take,
      }),
      this.prisma.penilaianMutasi.count({ where: { pegawaiId } }),
    ]);
    return {
      rows: rows.map<PenilaianPeriodeRow>((p) => ({
        id: p.id,
        periode: p.periode,
        keterangan: p.jenisMutasi,
        totalPoin: p.totalPoin,
      })),
      total,
    };
  }

  async findPenilaianTugasBelajarPaged(
    pegawaiId: string,
    skip: number,
    take: number
  ) {
    const [rows, total] = await Promise.all([
      this.prisma.penilaianTugasBelajar.findMany({
        where: { pegawaiId },
        orderBy: { periode: "desc" },
        skip,
        take,
      }),
      this.prisma.penilaianTugasBelajar.count({ where: { pegawaiId } }),
    ]);
    return {
      rows: rows.map<PenilaianPeriodeRow>((p) => ({
        id: p.id,
        periode: p.periode,
        keterangan: p.jenjangTujuan,
        totalPoin: p.totalPoin,
      })),
      total,
    };
  }

  async listParameterPoinLabels(): Promise<ParameterPoinLabel[]> {
    return this.prisma.parameterPoin.findMany({
      select: { modul: true, kriteria: true, label: true },
    });
  }
}
