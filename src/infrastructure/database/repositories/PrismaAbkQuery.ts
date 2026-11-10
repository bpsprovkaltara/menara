/**
 * Modul: Infrastructure: PrismaAbkQuery.ts
 * Tanggung jawab: Implementasi Prisma dari port IAbkQuery — seluruh query
 * baca ABK untuk RekapSelisih, RekomendasiPenugasan, dan SaranPromosi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import { readAbkConflicts } from "@/infrastructure/abk/read-abk-conflicts";
import type {
  AbkJenjangRow,
  AbkPeriodeKpRow,
  AbkPeriodeTupleRow,
  AbkPegawaiJenjangRow,
  AbkRekapData,
  AbkRekapFilter,
  AbkRencanaRow,
  AbkFormasiJenjangRow,
  IAbkQuery,
  RekomendasiFormasiRow,
  RekomendasiKandidatRow,
} from "@/core/repositories/IAbkQuery";

export class PrismaAbkQuery implements IAbkQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async loadRekapData(filter: AbkRekapFilter): Promise<AbkRekapData> {
    return this.prisma.$transaction(async (tx) => {
    const [kebutuhan, pegawai, formasi, penugasan] = await Promise.all([
      tx.kebutuhanPegawai.findMany({
        where: {
          formasiJabatan: {
            deletedAt: null,
            ...(filter.satkerId ? { satkerId: filter.satkerId } : {}),
            ...(filter.satkerIds ? { AND: { satkerId: { in: filter.satkerIds } } } : {}),
          },
        },
        select: {
          tahun: true,
          kebutuhan: true,
          formasiJabatan: {
            select: {
              id: true,
              satker: { select: { id: true, name: true, kodeBps: true } },
            },
          },
        },
      }),
      tx.pegawai.findMany({
        where: {
          status: StatusPegawai.AKTIF,
          deletedAt: null,
          ...(filter.satkerId ? { unitKerjaId: filter.satkerId } : {}),
          ...(filter.satkerIds ? { AND: { unitKerjaId: { in: filter.satkerIds } } } : {}),
        },
        select: {
          id: true,
          nip: true,
          unitKerjaId: true,
          status: true,
          statusKepegawaian: true,
          deletedAt: true,
        },
      }),
      tx.formasiJabatan.findMany({
        where: {
          deletedAt: null,
          ...(filter.satkerId ? { satkerId: filter.satkerId } : {}),
          ...(filter.satkerIds ? { AND: { satkerId: { in: filter.satkerIds } } } : {}),
        },
        select: { id: true, satkerId: true },
      }),
      tx.penugasanJabatan.findMany({
        select: {
          id: true,
          pegawaiId: true,
          formasiJabatanId: true,
          tglMulai: true,
          tglSelesai: true,
        },
      }),
    ]);
    const conflicts = await readAbkConflicts(tx, pegawai.map((row) => row.id));
    return { kebutuhan, pegawai, formasi, penugasan, conflicts };
    }, { isolationLevel: "RepeatableRead" });
  }

  async findFormasiUntukRekomendasi(
    formasiJabatanId: string
  ): Promise<RekomendasiFormasiRow | null> {
    const row = await this.prisma.formasiJabatan.findFirst({
      where: { id: formasiJabatanId, deletedAt: null },
      include: {
        jabatan: {
          select: { nama: true, jenisJabatan: true, jenjangJabatanId: true },
        },
      },
    });
    if (!row) return null;
    const { jabatan, ...formasi } = row;
    return {
      ...formasi,
      namaJabatan: jabatan.nama,
      jenisJabatan: jabatan.jenisJabatan,
      jenjangJabatanId: jabatan.jenjangJabatanId,
    };
  }

  async findKandidatPenugasan(
    satkerId: string,
    limit: number
  ): Promise<RekomendasiKandidatRow[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: {
        unitKerjaId: satkerId,
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        penugasanJabatan: { none: { tglSelesai: null } },
      },
      select: {
        id: true,
        unitKerjaId: true,
        namaLengkap: true,
        nip: true,
        jabatan: true,
        jabatanPenugasan: true,
        jenisJabatan: true,
        jenjangJabatanId: true,
        status: true,
        deletedAt: true,
        _count: {
          select: { penugasanJabatan: { where: { tglSelesai: null } } },
        },
      },
      orderBy: { namaLengkap: "asc" },
      take: Math.max(limit * 4, limit),
    });
    return rows.map((p) => {
      const { _count, ...ringkas } = p;
      return {
        ...ringkas,
        activeAssignmentCount: _count.penugasanJabatan,
      };
    });
  }

  async findPegawaiBerjenjang(filter: {
    unitKerjaIds?: string[];
    pegawaiIds?: string[];
  }): Promise<AbkPegawaiJenjangRow[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: {
        status: StatusPegawai.AKTIF,
        deletedAt: null,
        jenjangJabatanId: { not: null },
        ...(filter.unitKerjaIds
          ? { unitKerjaId: { in: filter.unitKerjaIds } }
          : {}),
        ...(filter.pegawaiIds ? { id: { in: filter.pegawaiIds } } : {}),
      },
      select: {
        id: true,
        namaLengkap: true,
        nip: true,
        unitKerjaId: true,
        jenjangJabatanId: true,
      },
      orderBy: { namaLengkap: "asc" },
    });
    // `jenjangJabatanId: { not: null }` di where menjamin non-null.
    return rows.map((r) => ({ ...r, jenjangJabatanId: r.jenjangJabatanId as string }));
  }

  listJenjang(): Promise<AbkJenjangRow[]> {
    return this.prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true, kategori: true, koefisienTahunan: true },
    });
  }

  findPredikatBaikId(): Promise<{ id: string } | null> {
    return this.prisma.predikatSkp.findUnique({
      where: { nama: "Baik" },
      select: { id: true },
    });
  }

  findPeriodeByTuples(
    tuples: Array<{ tahun: number; semester: number }>
  ): Promise<AbkPeriodeTupleRow[]> {
    if (tuples.length === 0) return Promise.resolve([]);
    return this.prisma.periodePerencanaan.findMany({
      where: { OR: tuples },
      select: { id: true, tahun: true, semester: true },
    });
  }

  findRencanaByPegawaiIds(pegawaiIds: string[]): Promise<AbkRencanaRow[]> {
    if (pegawaiIds.length === 0) return Promise.resolve([]);
    return this.prisma.rencanaPenugasan.findMany({
      where: {
        deletedAt: null,
        pegawaiId: { in: pegawaiIds },
      },
      select: { pegawaiId: true, tahun: true, periodeId: true },
    });
  }

  async findFormasiByJenjangDanSatker(
    jenjangJabatanIds: string[],
    satkerIds: string[]
  ): Promise<AbkFormasiJenjangRow[]> {
    if (jenjangJabatanIds.length === 0 || satkerIds.length === 0) return [];
    const rows = await this.prisma.formasiJabatan.findMany({
      where: {
        deletedAt: null,
        jabatan: { jenjangJabatanId: { in: jenjangJabatanIds } },
        satkerId: { in: satkerIds },
      },
      select: {
        id: true,
        satkerId: true,
        jabatan: { select: { jenjangJabatanId: true } },
      },
      orderBy: { jabatan: { nama: "asc" } },
    });
    return rows.map((f) => ({
      id: f.id,
      satkerId: f.satkerId,
      jenjangJabatanId: f.jabatan.jenjangJabatanId as string,
    }));
  }

  findPeriodeKpAktif(): Promise<AbkPeriodeKpRow[]> {
    return this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
    });
  }
}
