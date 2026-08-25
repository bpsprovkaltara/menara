/**
 * Modul: Adapter Prisma — KeanggotaanTim (baca-saja)
 * Tanggung jawab: Implementasi `IKeanggotaanTimRepository`; hanya query baca.
 * Mutasi keanggotaan berada di use case yang menerima `PrismaClient` langsung
 * (spec §5.2/§5.3). `findRiwayatByPegawai` join tim + fungsi untuk enrichment.
 */

import {
  type IKeanggotaanTimRepository,
  type RiwayatTimPegawaiRow,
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
    pegawaiId: raw.pegawaiId,
    peran: raw.peran,
    jenis: raw.jenis,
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

  async findPrimaryAktifByPegawai(pegawaiId: string) {
    const raw = await this.prisma.keanggotaanTim.findFirst({
      where: { pegawaiId, jenis: "PRIMARY", tglSelesai: null },
    });
    return raw ? mapToEntity(raw) : null;
  }

  async findAktifByPegawaiDanTim(pegawaiId: string, timKerjaId: string) {
    const raw = await this.prisma.keanggotaanTim.findFirst({
      where: { pegawaiId, timKerjaId, tglSelesai: null },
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
      },
    });
    return rows.map((raw) => ({
      keanggotaan: mapToEntity(raw),
      timNama: raw.tim.nama,
      fungsiKode: raw.tim.fungsi.kode,
      fungsiNama: raw.tim.fungsi.nama,
    }));
  }

  async findKetuaAktif(timKerjaId: string) {
    const raw = await this.prisma.keanggotaanTim.findFirst({
      where: { timKerjaId, peran: "KETUA", tglSelesai: null },
    });
    return raw ? mapToEntity(raw) : null;
  }
}
