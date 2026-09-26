/**
 * Modul: Infrastructure: PrismaPakQuery.ts
 * Tanggung jawab: Implementasi Prisma dari port IPakQuery — seluruh query
 * baca PAK/kenaikan pangkat.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { JenisJabatan, type StatusUsulan } from "@/generated/prisma/enums";
import type {
  IPakQuery,
  PakAkBulananDetailRow,
  PakAkBulananRingkasRow,
  PakDaftarPegawaiRow,
  PakPegawaiAnchorRow,
  PakPegawaiHeaderRow,
  PakPegawaiPageRow,
  PakPenetapanRow,
  PakRingkasanPegawaiRow,
  PakUsulanRow,
} from "@/core/repositories/IPakQuery";
import { startOfProjectionYear } from "@/core/use-cases/pak/resolve-pak-anchor";

const PENETAPAN_SELECT = {
  id: true,
  tanggalPak: true,
  periodeAkhir: true,
  basisAk: true,
  sumberData: true,
  sourceRow: true,
  bahanDinilai: true,
  nilaiPakLama: true,
  nilaiAkIntegrasi: true,
  nilaiAkKumulatif: true,
  targetAkSnapshot: true,
  koefisienTahunanSnapshot: true,
  golonganKodeSnapshot: true,
  jenjangNamaSnapshot: true,
  golongan: { select: { kode: true, batasAtas: true } },
} as const;

const ANCHOR_SELECT = {
  tanggalPak: true,
  periodeAkhir: true,
  nilaiPakLama: true,
  nilaiAkIntegrasi: true,
  nilaiAkKumulatif: true,
  targetAkSnapshot: true,
  koefisienTahunanSnapshot: true,
  golonganKodeSnapshot: true,
  jenjangNamaSnapshot: true,
  golongan: { select: { kode: true, batasAtas: true } },
} as const;

export class PrismaPakQuery implements IPakQuery {
  constructor(private readonly prisma: PrismaClient) {}

  findPegawaiAnchor(pegawaiId: string): Promise<PakPegawaiAnchorRow | null> {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jenisJabatan: true,
        jenjangJabatan: { select: { nama: true, koefisienTahunan: true } },
        golonganRef: { select: { kode: true, batasAtas: true } },
      },
    });
  }

  findPenetapanAnchorTerbaru(
    pegawaiId: string,
    periodeAkhirSebelum: Date
  ): Promise<PakPenetapanRow | null> {
    return this.prisma.penetapanPak.findFirst({
      where: { pegawaiId, periodeAkhir: { lt: periodeAkhirSebelum } },
      orderBy: { periodeAkhir: "desc" },
      select: PENETAPAN_SELECT,
    });
  }

  findPeriodeKpAktif() {
    return this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      orderBy: { tanggalEfektif: "asc" },
      select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
    });
  }

  findPredikatById(id: string) {
    return this.prisma.predikatSkp.findUnique({
      where: { id },
      select: { nama: true, pengali: true },
    });
  }

  findAkBulananTahun(
    pegawaiId: string,
    tahun: number
  ): Promise<PakAkBulananRingkasRow[]> {
    return this.prisma.akBulanan.findMany({
      where: { pegawaiId, tahun },
      select: { bulan: true, akFinal: true },
      orderBy: { bulan: "asc" },
    });
  }

  findPredikatBaik() {
    return this.prisma.predikatSkp.findUnique({
      where: { nama: "Baik" },
      select: { nama: true, pengali: true },
    });
  }

  async loadDaftarKenaikan(tahun: number): Promise<PakDaftarPegawaiRow[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jenisJabatan: true,
        jenjangJabatan: { select: { nama: true, koefisienTahunan: true } },
        golonganRef: { select: { kode: true, batasAtas: true } },
        penetapanPak: {
          where: { periodeAkhir: { lt: startOfProjectionYear(tahun) } },
          orderBy: { periodeAkhir: "desc" },
          take: 1,
          select: PENETAPAN_SELECT,
        },
        akBulanan: {
          where: { tahun },
          select: { bulan: true, akFinal: true },
        },
      },
    });
    return rows as PakDaftarPegawaiRow[];
  }

  async loadRingkasanJf(tahun: number): Promise<PakRingkasanPegawaiRow[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: { deletedAt: null, jenisJabatan: JenisJabatan.FUNGSIONAL },
      select: {
        id: true,
        jenjangJabatan: { select: { koefisienTahunan: true } },
        golonganRef: { select: { batasAtas: true } },
        penetapanPak: {
          where: { periodeAkhir: { lt: startOfProjectionYear(tahun) } },
          orderBy: { periodeAkhir: "desc" },
          take: 1,
          select: ANCHOR_SELECT,
        },
        akBulanan: {
          where: { tahun },
          select: { bulan: true, akFinal: true },
        },
        usulanKenaikanPangkat: {
          select: {
            statusDokumen: true,
            statusUjiKompetensi: true,
            statusUsulan: true,
          },
        },
      },
    });
    return rows as unknown as PakRingkasanPegawaiRow[];
  }

  findPegawaiHeader(pegawaiId: string): Promise<PakPegawaiHeaderRow | null> {
    return this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jenisJabatan: true,
        jenjangJabatan: { select: { nama: true } },
        golonganRef: { select: { kode: true } },
        unitKerja: { select: { name: true } },
      },
    });
  }

  findPenetapanPage(
    pegawaiId: string,
    skip: number,
    take: number
  ): Promise<PakPenetapanRow[]> {
    return this.prisma.penetapanPak.findMany({
      where: { pegawaiId },
      orderBy: { tanggalPak: "desc" },
      skip,
      take,
      select: PENETAPAN_SELECT,
    });
  }

  countPenetapan(pegawaiId: string): Promise<number> {
    return this.prisma.penetapanPak.count({ where: { pegawaiId } });
  }

  findAkBulananDetail(
    pegawaiId: string,
    tahun: number
  ): Promise<PakAkBulananDetailRow[]> {
    return this.prisma.akBulanan.findMany({
      where: { pegawaiId, tahun },
      select: {
        id: true,
        bulan: true,
        sumberAk: true,
        akManual: true,
        akFinal: true,
        predikatSkp: { select: { nama: true } },
      },
      orderBy: { bulan: "asc" },
    });
  }

  listGolonganOptions() {
    return this.prisma.golongan.findMany({
      where: { jenis: "PNS" },
      select: { id: true, kode: true },
      orderBy: { batasAtas: "asc" },
    });
  }

  listPredikatOptions() {
    return this.prisma.predikatSkp.findMany({
      select: { id: true, nama: true, pengali: true },
      orderBy: { pengali: "desc" },
    });
  }

  findUsulanByPegawai(pegawaiId: string): Promise<PakUsulanRow[]> {
    return this.prisma.usulanKenaikanPangkat.findMany({
      where: { pegawaiId },
      select: {
        id: true,
        periodeId: true,
        golonganAwalId: true,
        golonganTujuanId: true,
        akSaatUsul: true,
        statusAk: true,
        statusDokumen: true,
        statusUjiKompetensi: true,
        statusUsulan: true,
        catatanVerifikator: true,
        createdAt: true,
        pegawai: { select: { namaLengkap: true, nip: true } },
        golonganAwal: { select: { kode: true } },
        golonganTujuan: { select: { kode: true } },
        periode: { select: { nama: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findUsulanPage(filter: {
    statusUsulan?: StatusUsulan;
    skip: number;
    take: number;
  }): Promise<{ rows: PakUsulanRow[]; total: number }> {
    const where = {
      ...(filter.statusUsulan && { statusUsulan: filter.statusUsulan }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.usulanKenaikanPangkat.findMany({
        where,
        select: {
          id: true,
          periodeId: true,
          golonganAwalId: true,
          golonganTujuanId: true,
          akSaatUsul: true,
          statusAk: true,
          statusDokumen: true,
          statusUjiKompetensi: true,
          statusUsulan: true,
          catatanVerifikator: true,
          createdAt: true,
          pegawai: { select: { namaLengkap: true, nip: true } },
          golonganAwal: { select: { kode: true } },
          golonganTujuan: { select: { kode: true } },
          periode: { select: { nama: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.usulanKenaikanPangkat.count({ where }),
    ]);
    return { rows, total };
  }

  async countUsulanByStatus() {
    const rows = await this.prisma.usulanKenaikanPangkat.groupBy({
      by: ["statusUsulan"],
      _count: { _all: true },
    });
    return rows.map((r) => ({
      statusUsulan: r.statusUsulan,
      count: r._count._all,
    }));
  }

  listPeriodeAktifOptions() {
    return this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      orderBy: { tanggalEfektif: "asc" },
      select: { id: true, nama: true },
    });
  }

  findRiwayatAk(akBulananIds: string[]) {
    return this.prisma.auditLog.findMany({
      where: { entity: "ak_bulanan", entityId: { in: akBulananIds } },
      orderBy: { occurredAt: "desc" },
      take: 20,
      select: {
        id: true,
        entity: true,
        entityId: true,
        action: true,
        occurredAt: true,
      },
    });
  }

  async findPakPegawaiPage(input: {
    search?: string;
    unitKerjaId?: string;
    tahun: number;
    skip: number;
    take: number;
  }): Promise<{ rows: PakPegawaiPageRow[]; total: number }> {
    const where: {
      deletedAt: null;
      OR?: Array<
        { namaLengkap: { contains: string; mode: "insensitive" } } | { nip: { contains: string; mode: "insensitive" } }
      >;
      unitKerjaId?: string;
    } = { deletedAt: null };
    if (input.search) {
      where.OR = [
        { namaLengkap: { contains: input.search, mode: "insensitive" } },
        { nip: { contains: input.search, mode: "insensitive" } },
      ];
    }
    if (input.unitKerjaId) where.unitKerjaId = input.unitKerjaId;

    const [rawRows, total] = await Promise.all([
      this.prisma.pegawai.findMany({
        where,
        select: {
          id: true,
          namaLengkap: true,
          nip: true,
          golongan: true,
          jenjangJabatan: { select: { nama: true } },
          golonganRef: { select: { kode: true } },
          penetapanPak: {
            orderBy: { tanggalPak: "desc" },
            take: 1,
            select: { nilaiAkKumulatif: true, tanggalPak: true },
          },
          _count: {
            select: { akBulanan: { where: { tahun: input.tahun } } },
          },
        },
        orderBy: { namaLengkap: "asc" },
        skip: input.skip,
        take: input.take,
      }),
      this.prisma.pegawai.count({ where }),
    ]);

    return {
      rows: rawRows.map((r) => ({
        id: r.id,
        namaLengkap: r.namaLengkap,
        nip: r.nip,
        jenjangNama: r.jenjangJabatan?.nama ?? null,
        golonganKode: r.golonganRef?.kode ?? null,
        golonganTeks: r.golongan,
        pakTerakhir: r.penetapanPak[0] ?? null,
        jumlahAkBulananTahun: r._count.akBulanan,
      })),
      total,
    };
  }

  async hitungRingkasanPakPegawai(tahun: number) {
    const [totalPegawai, totalPunyaPak, totalAkTahun] = await Promise.all([
      this.prisma.pegawai.count({ where: { deletedAt: null } }),
      this.prisma.pegawai.count({
        where: { deletedAt: null, penetapanPak: { some: {} } },
      }),
      this.prisma.akBulanan.count({ where: { tahun } }),
    ]);
    return { totalPegawai, totalPunyaPak, totalAkTahun };
  }

  findPenetapanTerbaru(pegawaiId: string): Promise<PakPenetapanRow | null> {
    return this.prisma.penetapanPak.findFirst({
      where: { pegawaiId },
      orderBy: { tanggalPak: "desc" },
      select: PENETAPAN_SELECT,
    });
  }
}
