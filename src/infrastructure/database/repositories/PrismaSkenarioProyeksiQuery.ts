/**
 * Modul: Implementasi Prisma ISkenarioProyeksiQuery.
 * Tanggung jawab: Query baca untuk skenario proyeksi — pegawai + jenjang +
 * golongan, PAK terbaru sebelum cutoff, predikat SKP, AK bulanan, periode KP.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  ISkenarioProyeksiQuery,
  PegawaiSkenarioRow,
} from "@/core/repositories/ISkenarioProyeksiQuery";

const PEGAWAI_SELECT = {
  id: true,
  namaLengkap: true,
  jenjangJabatan: { select: { koefisienTahunan: true } },
  golonganRef: { select: { batasAtas: true } },
} as const;

function mapPegawai(raw: {
  id: string;
  namaLengkap: string;
  jenjangJabatan: { koefisienTahunan: number | null } | null;
  golonganRef: { batasAtas: number | null } | null;
}): PegawaiSkenarioRow {
  return raw;
}

export class PrismaSkenarioProyeksiQuery implements ISkenarioProyeksiQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findPegawaiUntukSkenario(pegawaiIds: string[]) {
    const rows = await this.prisma.pegawai.findMany({
      where: { id: { in: pegawaiIds }, deletedAt: null },
      select: PEGAWAI_SELECT,
    });
    return rows.map(mapPegawai);
  }

  async findPenetapanTerbaruSebelum(pegawaiIds: string[], sebelum: Date) {
    return this.prisma.penetapanPak.findMany({
      where: { pegawaiId: { in: pegawaiIds }, periodeAkhir: { lt: sebelum } },
      orderBy: [{ pegawaiId: "asc" }, { periodeAkhir: "desc" }],
      select: {
        pegawaiId: true,
        nilaiPakLama: true,
        nilaiAkIntegrasi: true,
        nilaiAkKumulatif: true,
        targetAkSnapshot: true,
        koefisienTahunanSnapshot: true,
        golonganKodeSnapshot: true,
        jenjangNamaSnapshot: true,
        golongan: { select: { batasAtas: true } },
      },
    });
  }

  async findPredikatSkp(id: string) {
    return (
      (await this.prisma.predikatSkp.findUnique({
        where: { id },
        select: { id: true, nama: true, pengali: true },
      })) ?? null
    );
  }

  async findPengaliPredikat(ids: string[]) {
    if (ids.length === 0) return [];
    return this.prisma.predikatSkp.findMany({
      where: { id: { in: ids } },
      select: { id: true, pengali: true },
    });
  }

  async findAkBulananPegawai(pegawaiId: string) {
    return this.prisma.akBulanan.findMany({
      where: { pegawaiId },
      select: { tahun: true, bulan: true, akFinal: true },
    });
  }

  async findPeriodeAktif() {
    return this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
    });
  }

  async pegawaiAda(pegawaiId: string) {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      select: { id: true },
    });
    return pegawai != null;
  }
}
