/**
 * Modul: PrismaPerencanaanQuery
 * Tanggung jawab: Implementasi port IPerencanaanPageQuery — bacaan
 * halaman /perencanaan/* (formasi detail, form kebutuhan/penugasan,
 * rencana per periode). Query adalah klon persis implementasi halaman
 * lama; perubahan urutan/where harus disengaja.
 */

import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { StatusPegawai } from "@/generated/prisma/enums";
import type {
  IPerencanaanPageQuery,
  FormasiHeaderRow,
  KebutuhanTahunRow,
  PenugasanFormasiRow,
  PenugasanAktualRow,
  JabatanKatalogRow,
  KebutuhanExistingRow,
  FormasiLabelRow,
  PegawaiRencanaRow,
  PegawaiRencanaPageFilter,
  PegawaiNipOption,
} from "@/core/repositories/IPerencanaanPageQuery";

const FORMASI_LABEL_SELECT = {
  id: true,
  jabatan: { select: { nama: true } },
  satker: { select: { name: true } },
} as const;

type FormasiLabelDbRow = {
  id: string;
  jabatan: { nama: string };
  satker: { name: string };
};

function mapFormasiLabel(row: FormasiLabelDbRow): FormasiLabelRow {
  return {
    id: row.id,
    jabatanNama: row.jabatan.nama,
    satkerNama: row.satker.name,
  };
}

export class PrismaPerencanaanPageQuery implements IPerencanaanPageQuery {
  constructor(private readonly prisma: PrismaClient) {}

  async findFormasiHeader(formasiId: string): Promise<FormasiHeaderRow | null> {
    const row = await this.prisma.formasiJabatan.findFirst({
      where: { id: formasiId, deletedAt: null },
      select: {
        id: true,
        satkerId: true,
        jabatanId: true,
        satker: { select: { name: true, kodeBps: true } },
        jabatan: {
          select: {
            id: true,
            nama: true,
            jenisJabatan: true,
            jenjangJabatan: { select: { nama: true } },
          },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      satkerId: row.satkerId,
      jabatanId: row.jabatanId,
      satkerNama: row.satker.name,
      satkerKodeBps: row.satker.kodeBps,
      jabatanNama: row.jabatan.nama,
      jenisJabatan: row.jabatan.jenisJabatan,
      jenjangNama: row.jabatan.jenjangJabatan?.nama ?? null,
    };
  }

  async findKebutuhanPaged(
    formasiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: KebutuhanTahunRow[]; total: number }> {
    const [rows, total] = await Promise.all([
      this.prisma.kebutuhanPegawai.findMany({
        where: { formasiJabatanId: formasiId },
        include: {
          detail: { include: { jenjangJabatan: { select: { nama: true } } } },
        },
        orderBy: { tahun: "asc" },
        skip,
        take,
      }),
      this.prisma.kebutuhanPegawai.count({
        where: { formasiJabatanId: formasiId },
      }),
    ]);
    return {
      rows: rows.map((k) => ({
        id: k.id,
        tahun: k.tahun,
        kebutuhan: k.kebutuhan,
        detail: k.detail.map((d) => ({
          jenjangNama: d.jenjangJabatan.nama,
          jumlah: d.jumlah,
        })),
      })),
      total,
    };
  }

  async findPenugasanPaged(
    formasiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: PenugasanFormasiRow[]; total: number }> {
    const [rows, total] = await Promise.all([
      this.prisma.penugasanJabatan.findMany({
        where: { formasiJabatanId: formasiId },
        include: {
          pegawai: { select: { id: true, namaLengkap: true, nip: true } },
        },
        orderBy: [
          { tglSelesai: { sort: "asc", nulls: "first" } },
          { createdAt: "desc" },
        ],
        skip,
        take,
      }),
      this.prisma.penugasanJabatan.count({
        where: { formasiJabatanId: formasiId },
      }),
    ]);
    return {
      rows: rows.map((p) => ({
        id: p.id,
        pegawaiId: p.pegawai.id,
        pegawaiNama: p.pegawai.namaLengkap,
        pegawaiNip: p.pegawai.nip,
        statusPengisian: p.statusPengisian,
        tglMulai: p.tglMulai,
        tglSelesai: p.tglSelesai,
      })),
      total,
    };
  }

  async findPenugasanAktual(formasiId: string): Promise<PenugasanAktualRow[]> {
    const rows = await this.prisma.penugasanJabatan.findMany({
      // Semua penugasan pegawai yang pernah ditugaskan di formasi ini —
      // penugasan lain diperlukan agar deteksi konflik multi-penugasan
      // bekerja sama dengan classifyWorkforceSnapshot di Peta Jabatan.
      where: {
        formasiJabatan: { deletedAt: null },
        pegawai: { penugasanJabatan: { some: { formasiJabatanId: formasiId } } },
      },
      select: {
        id: true,
        pegawaiId: true,
        formasiJabatanId: true,
        tglMulai: true,
        tglSelesai: true,
        pegawai: {
          select: {
            id: true,
            unitKerjaId: true,
            status: true,
            deletedAt: true,
            statusKepegawaian: true,
          },
        },
        formasiJabatan: { select: { id: true, satkerId: true } },
      },
    });
    return rows;
  }

  async listJabatanKatalogAktif(): Promise<JabatanKatalogRow[]> {
    // Jabatan nonaktif tidak ditawarkan untuk kursi baru, tapi kursi yang
    // sudah memakainya tetap sah.
    const rows = await this.prisma.jabatan.findMany({
      where: { aktif: true },
      select: {
        id: true,
        nama: true,
        jenisJabatan: true,
        jenjangJabatan: { select: { nama: true } },
      },
      orderBy: { nama: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      nama: r.nama,
      jenisJabatan: r.jenisJabatan,
      jenjangNama: r.jenjangJabatan?.nama ?? null,
    }));
  }

  async findKebutuhanExisting(
    formasiId: string,
    tahun: number
  ): Promise<KebutuhanExistingRow | null> {
    const existing = await this.prisma.kebutuhanPegawai.findUnique({
      where: {
        formasiJabatanId_tahun: { formasiJabatanId: formasiId, tahun },
      },
      include: { detail: true },
    });
    if (!existing) return null;
    return {
      tahun: existing.tahun,
      kebutuhan: existing.kebutuhan,
      detail: existing.detail.map((d) => ({
        jenjangJabatanId: d.jenjangJabatanId,
        jumlah: d.jumlah,
      })),
    };
  }

  async listJenjangPerencanaan(): Promise<{ id: string; nama: string }[]> {
    return this.prisma.jenjangJabatan.findMany({
      select: { id: true, nama: true },
      orderBy: [{ kategori: "asc" }, { koefisienTahunan: "asc" }],
    });
  }

  async findPegawaiTanpaPenugasanAktif(
    satkerId: string
  ): Promise<PegawaiNipOption[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: {
        unitKerjaId: satkerId,
        deletedAt: null,
        status: StatusPegawai.AKTIF,
        penugasanJabatan: { none: { tglSelesai: null } },
      },
      select: { id: true, namaLengkap: true, nip: true },
      orderBy: { namaLengkap: "asc" },
    });
    return rows;
  }

  async findSatkerOptionsByIds(
    ids: string[]
  ): Promise<{ id: string; nama: string }[]> {
    const rows = await this.prisma.unitKerja.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    return rows.map((r) => ({ id: r.id, nama: r.name }));
  }

  async findFormasiLabels(ids: string[]): Promise<FormasiLabelRow[]> {
    const rows = await this.prisma.formasiJabatan.findMany({
      where: { id: { in: ids } },
      select: FORMASI_LABEL_SELECT,
    });
    return rows.map(mapFormasiLabel);
  }

  async findPegawaiRencanaPage(
    filter: PegawaiRencanaPageFilter
  ): Promise<{ rows: PegawaiRencanaRow[]; total: number }> {
    const where: Prisma.PegawaiWhereInput = {
      deletedAt: null,
      status: StatusPegawai.AKTIF,
    };
    if (filter.satkerIds) where.unitKerjaId = { in: filter.satkerIds };
    if (filter.jabatan) where.jabatan = filter.jabatan;
    if (filter.ids) where.id = { in: filter.ids };
    if (filter.search) {
      where.OR = [
        { namaLengkap: { contains: filter.search, mode: "insensitive" } },
        { nip: { contains: filter.search, mode: "insensitive" } },
      ];
    }
    const [rows, total] = await Promise.all([
      this.prisma.pegawai.findMany({
        where,
        include: { unitKerja: { select: { name: true } } },
        orderBy: { namaLengkap: "asc" },
        skip: filter.skip,
        take: filter.take,
      }),
      this.prisma.pegawai.count({ where }),
    ]);
    return {
      rows: rows.map((p) => ({
        id: p.id,
        namaLengkap: p.namaLengkap,
        nip: p.nip,
        jabatan: p.jabatan,
        unitKerjaNama: p.unitKerja.name,
      })),
      total,
    };
  }

  async listDistinctJabatan(satkerIds?: string[]): Promise<string[]> {
    const rows = await this.prisma.pegawai.findMany({
      where: {
        deletedAt: null,
        status: StatusPegawai.AKTIF,
        ...(satkerIds && { unitKerjaId: { in: satkerIds } }),
      },
      distinct: ["jabatan"],
      select: { jabatan: true },
      orderBy: { jabatan: "asc" },
    });
    return rows.map((r) => r.jabatan);
  }

  async listPegawaiAktifNip(): Promise<PegawaiNipOption[]> {
    return this.prisma.pegawai.findMany({
      where: { deletedAt: null, status: StatusPegawai.AKTIF },
      select: { id: true, namaLengkap: true, nip: true },
      orderBy: { namaLengkap: "asc" },
    });
  }

  async listFormasiAktifOptions(): Promise<FormasiLabelRow[]> {
    const rows = await this.prisma.formasiJabatan.findMany({
      where: { deletedAt: null },
      select: FORMASI_LABEL_SELECT,
      orderBy: { jabatan: { nama: "asc" } },
    });
    return rows.map(mapFormasiLabel);
  }
}
