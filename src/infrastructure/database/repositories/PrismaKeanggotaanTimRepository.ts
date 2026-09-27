/**
 * Modul: Adapter Prisma — KeanggotaanTim (baca-saja)
 * Tanggung jawab: Implementasi `IKeanggotaanTimRepository`; hanya query baca.
 * Mutasi keanggotaan berada di use case yang menerima `PrismaClient` langsung
 * (spec §5.2/§5.3). `findRiwayatByPegawai` join tim + fungsi + satker + slot.
 */

import {
  type IKeanggotaanTimRepository,
  type RiwayatTimPegawaiRow,
  type RiwayatTimRow,
  type FindByTimOpts,
} from "@/core/repositories/IKeanggotaanTimRepository";
import { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import type { PrismaClient } from "@/generated/prisma/client";

type KeanggotaanRow = Awaited<
  ReturnType<PrismaClient["keanggotaanTim"]["findFirstOrThrow"]>
>;

function mapToEntity(raw: KeanggotaanRow): KeanggotaanTim {
  return KeanggotaanTim.reconstitute({
    id: raw.id,
    timKerjaId: raw.timKerjaId,
    unitKerjaId: raw.unitKerjaId,
    pegawaiId: raw.pegawaiId,
    jabatanPenugasanId: raw.jabatanPenugasanId,
    sumber: raw.sumber,
    tglMulai: raw.tglMulai,
    tglSelesai: raw.tglSelesai,
    keterangan: raw.keterangan,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });
}

export class PrismaKeanggotaanTimRepository implements IKeanggotaanTimRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAktifByPegawai(pegawaiId: string) {
    const rows = await this.prisma.keanggotaanTim.findMany({
      where: { pegawaiId, tglSelesai: null, pegawai: { deletedAt: null } },
      orderBy: [{ tglMulai: "desc" }],
    });
    return rows.map(mapToEntity);
  }

  async findAktifByPegawaiTimSatker(
    pegawaiId: string,
    timKerjaId: string,
    unitKerjaId: string,
  ) {
    const raw = await this.prisma.keanggotaanTim.findFirst({
      where: { pegawaiId, timKerjaId, unitKerjaId, tglSelesai: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findByTim(
    timKerjaId: string,
    opts: FindByTimOpts,
  ): Promise<KeanggotaanTim[]> {
    const rows = await this.prisma.keanggotaanTim.findMany({
      where: { timKerjaId },
      orderBy: [{ tglMulai: "desc" }],
    });
    const entities = rows.map(mapToEntity);
    if (opts.termasukRiwayat) return entities;
    if (opts.pada) return entities.filter((k) => k.berlakuPada(opts.pada!));
    return entities.filter((k) => k.aktif);
  }

  async findRiwayatByPegawai(
    pegawaiId: string,
  ): Promise<RiwayatTimPegawaiRow[]> {
    const rows = await this.prisma.keanggotaanTim.findMany({
      where: { pegawaiId },
      orderBy: [{ tglMulai: "desc" }],
      include: {
        tim: { include: { fungsi: true } },
        unitKerja: { select: { name: true } },
        jabatanPenugasan: { select: { nama: true } },
      },
    });
    return rows.map((raw) => ({
      keanggotaan: mapToEntity(raw),
      timNama: raw.tim.nama,
      fungsiKode: raw.tim.fungsi?.kode ?? null,
      fungsiNama: raw.tim.fungsi?.nama ?? null,
      satkerNama: raw.unitKerja.name,
      jabatanPenugasanNama: raw.jabatanPenugasan.nama,
    }));
  }

  async findRiwayatByTim(timKerjaId: string): Promise<RiwayatTimRow[]> {
    const rows = await this.prisma.keanggotaanTim.findMany({
      where: { timKerjaId },
      orderBy: [{ tglMulai: "desc" }],
      include: {
        pegawai: { select: { namaLengkap: true } },
        unitKerja: { select: { name: true } },
        jabatanPenugasan: { select: { nama: true } },
      },
    });
    return rows.map((raw) => ({
      keanggotaan: mapToEntity(raw),
      pegawaiNama: raw.pegawai.namaLengkap,
      satkerNama: raw.unitKerja.name,
      jabatanPenugasanNama: raw.jabatanPenugasan.nama,
    }));
  }

  async findAktifByTimDanJabatanPenugasan(
    timKerjaId: string,
    jabatanPenugasanId: string,
  ) {
    const rows = await this.prisma.keanggotaanTim.findMany({
      where: { timKerjaId, jabatanPenugasanId, tglSelesai: null },
    });
    return rows.map(mapToEntity);
  }

  async findKetuaAktifPada(
    timKerjaId: string,
    unitKerjaId: string,
    kecualiPegawaiId: string,
    pada: Date,
  ) {
    const rows = await this.prisma.keanggotaanTim.findMany({
      where: {
        timKerjaId,
        unitKerjaId,
        pegawaiId: { not: kecualiPegawaiId },
        jabatanPenugasan: { kode: "KETUA", deletedAt: null },
      },
      orderBy: [{ tglMulai: "desc" }],
    });
    return rows.map(mapToEntity).find((row) => row.berlakuPada(pada)) ?? null;
  }
}
