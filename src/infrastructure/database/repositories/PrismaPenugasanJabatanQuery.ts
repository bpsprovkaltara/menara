/**
 * Modul: PrismaPenugasanJabatanQuery
 * Tanggung jawab: Implementasi port IPenugasanJabatanQuery — query
 * read-only untuk papan penempatan dan antrean belum ditempatkan.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import type {
  IPenugasanJabatanQuery,
  KursiPapanRow,
} from "@/core/repositories/IPenugasanJabatanQuery";

export class PrismaPenugasanJabatanQuery implements IPenugasanJabatanQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findPegawaiAntrean(satkerIds?: string[]) {
    const rows = await this.prisma.pegawai.findMany({
      where: {
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        ...(satkerIds ? { unitKerjaId: { in: satkerIds } } : {}),
      },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jabatanId: true,
        statusKepegawaian: true,
        unitKerjaId: true,
        unitKerja: { select: { name: true } },
      },
      orderBy: [{ unitKerja: { kodeBps: "asc" } }, { namaLengkap: "asc" }],
    });
    return rows.map((row) => ({ ...row, unitKerjaName: row.unitKerja.name }));
  }

  findFormasiAntrean(satkerIds?: string[]) {
    return this.prisma.formasiJabatan.findMany({
      where: {
        deletedAt: null,
        ...(satkerIds ? { satkerId: { in: satkerIds } } : {}),
      },
      select: { id: true, satkerId: true, jabatanId: true },
    });
  }

  findPenugasanSemua() {
    return this.prisma.penugasanJabatan.findMany({
      select: {
        id: true,
        pegawaiId: true,
        formasiJabatanId: true,
        tglMulai: true,
        tglSelesai: true,
      },
    });
  }

  findSatkerPapan(satkerId: string) {
    return this.prisma.unitKerja.findFirst({
      where: { id: satkerId, deletedAt: null },
      select: { id: true, name: true, kodeBps: true },
    });
  }

  async findKursiPapan(satkerId: string, tahun: number) {
    const rows = await this.prisma.formasiJabatan.findMany({
      where: { satkerId, deletedAt: null },
      select: {
        id: true,
        jabatanId: true,
        jabatan: { select: { nama: true } },
        kebutuhan: { where: { tahun }, select: { kebutuhan: true } },
        penugasan: {
          select: {
            id: true,
            pegawaiId: true,
            statusPengisian: true,
            tglMulai: true,
            tglSelesai: true,
            pegawai: { select: { namaLengkap: true } },
          },
        },
      },
      orderBy: { jabatan: { nama: "asc" } },
    });
    return rows.map<KursiPapanRow>((row) => ({
      formasiJabatanId: row.id,
      jabatanId: row.jabatanId,
      jabatanNama: row.jabatan.nama,
      kebutuhanTahun: row.kebutuhan[0]?.kebutuhan ?? 0,
      pengisi: row.penugasan.map((item) => ({
        penugasanId: item.id,
        pegawaiId: item.pegawaiId,
        namaLengkap: item.pegawai.namaLengkap,
        statusPengisian: item.statusPengisian,
        tglMulai: item.tglMulai,
        tglSelesai: item.tglSelesai,
      })),
    }));
  }

  findKandidatPapan(satkerId: string) {
    return this.prisma.pegawai.findMany({
      where: {
        unitKerjaId: satkerId,
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        penugasanJabatan: { none: { tglSelesai: null } },
      },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jabatanId: true,
      },
      orderBy: { namaLengkap: "asc" },
    });
  }
}
