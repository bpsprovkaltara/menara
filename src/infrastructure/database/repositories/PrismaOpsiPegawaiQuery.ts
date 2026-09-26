/**
 * Modul: PrismaOpsiPegawaiQuery
 * Tanggung jawab: Implementasi port IOpsiPegawaiQuery — dropdown form
 * pegawai dengan field minimal (tanpa PII).
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import type {
  IOpsiPegawaiQuery,
  OpsiSatker,
} from "@/core/repositories/IOpsiPegawaiQuery";

export class PrismaOpsiPegawaiQuery implements IOpsiPegawaiQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findSatker() {
    const rows = await this.prisma.unitKerja.findMany({
      where: { deletedAt: null, kodeBps: { not: null } },
      select: { id: true, name: true },
      orderBy: { kodeBps: "asc" },
    });
    return rows.map((r) => ({ id: r.id, nama: r.name }));
  }

  async findSatkerByIds(ids: string[]): Promise<OpsiSatker[]> {
    if (ids.length === 0) return [];
    const rows = await this.prisma.unitKerja.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    return rows.map((r) => ({ id: r.id, nama: r.name }));
  }

  async findJenjang() {
    const rows = await this.prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: { nama: "asc" },
    });
    return rows;
  }

  async findGolongan() {
    const rows = await this.prisma.golongan.findMany({
      // Bagian 1 menjaga perilaku lama: form pegawai belum menawarkan golongan
      // PPPK. Pembukaannya terjadi di Bagian 3, saat referensi golongan pegawai
      // menjadi wajib.
      where: { jenis: "PNS" },
      select: { id: true, kode: true },
      orderBy: { batasAtas: "asc" },
    });
    return rows;
  }

  async findPegawaiAktif(kecualiId?: string) {
    const rows = await this.prisma.pegawai.findMany({
      where: {
        deletedAt: null,
        status: StatusPegawai.AKTIF,
        ...(kecualiId ? { id: { not: kecualiId } } : {}),
      },
      select: { id: true, namaLengkap: true, unitKerjaId: true },
      orderBy: { namaLengkap: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      nama: r.namaLengkap,
      unitKerjaId: r.unitKerjaId,
    }));
  }
}
