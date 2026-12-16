/**
 * Modul: Infrastructure: PrismaKatalogJabatanStore.ts
 * Tanggung jawab: Implementasi Prisma dari port IKatalogJabatanStore.
 * Semua query Prisma katalog jabatan dipusatkan di sini; pembuatan jabatan
 * beserta alias kanonisnya dijalankan dalam satu transaksi.
 */

import type { PrismaClient } from "@/generated/prisma/client";
import type {
  IKatalogJabatanStore,
  JabatanBaruInput,
  KatalogJabatanRow,
  PemakaianJabatanRow,
} from "@/core/repositories/IKatalogJabatanStore";
import { withPrismaErrorMapping } from "@/infrastructure/database/prisma/map-prisma-error";
import { normalisasiAlias } from "@/shared/utils/jabatan";

export class PrismaKatalogJabatanStore implements IKatalogJabatanStore {
  constructor(private readonly prisma: PrismaClient) {}

  async listJabatan(search?: string): Promise<KatalogJabatanRow[]> {
    const rows = await this.prisma.jabatan.findMany({
      where: search
        ? {
            OR: [
              { nama: { contains: search, mode: "insensitive" } },
              { alias: { some: { alias: { contains: normalisasiAlias(search) } } } },
            ],
          }
        : undefined,
      select: {
        id: true,
        nama: true,
        rumpun: true,
        jenisJabatan: true,
        pimpinanUnit: true,
        aktif: true,
        jenjangJabatan: { select: { nama: true } },
        digantikanOleh: { select: { id: true, nama: true } },
        alias: {
          select: { id: true, alias: true, sumber: true },
          orderBy: { alias: "asc" },
        },
        _count: {
          select: {
            formasiJabatan: { where: { deletedAt: null } },
            pegawai: true,
          },
        },
      },
      // Diurutkan per rumpun lebih dulu supaya jenjang satu bidang keahlian
      // berdampingan — itu bentuk yang dipakai orang saat membaca struktur.
      orderBy: [{ rumpun: "asc" }, { nama: "asc" }],
    });

    return rows.map((row) => ({
      id: row.id,
      nama: row.nama,
      rumpun: row.rumpun,
      jenisJabatan: row.jenisJabatan,
      jenjangJabatan: row.jenjangJabatan?.nama ?? null,
      pimpinanUnit: row.pimpinanUnit,
      digantikanOleh: row.digantikanOleh,
      aktif: row.aktif,
      jumlahFormasi: row._count.formasiJabatan,
      jumlahPegawai: row._count.pegawai,
      alias: row.alias,
    }));
  }

  findJabatanByNama(nama: string): Promise<{ id: string } | null> {
    return this.prisma.jabatan.findUnique({ where: { nama } });
  }

  findJabatanById(id: string): Promise<{ id: string } | null> {
    return this.prisma.jabatan.findUnique({ where: { id } });
  }

  findJenjangIdByNama(nama: string): Promise<{ id: string } | null> {
    return this.prisma.jenjangJabatan.findUnique({
      where: { nama },
      select: { id: true },
    });
  }

  async insertJabatanDenganAlias(
    input: JabatanBaruInput
  ): Promise<{ id: string }> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
      const row = await tx.jabatan.create({
        data: {
          nama: input.nama,
          rumpun: input.rumpun,
          jenisJabatan: input.jenisJabatan,
          jenjangJabatanId: input.jenjangJabatanId,
          pimpinanUnit: input.pimpinanUnit,
        },
        select: { id: true },
      });
      // Nama kanonis selalu jadi alias dirinya sendiri, supaya resolusi impor
      // hanya punya satu jalur.
      await tx.jabatanAlias.create({
        data: {
          jabatanId: row.id,
          alias: input.aliasKanonis,
          sumber: "manual",
        },
      });
      return row;
      })
    );
  }

  async findPemakaianJabatan(id: string): Promise<PemakaianJabatanRow | null> {
    const row = await this.prisma.jabatan.findUnique({
      where: { id },
      select: {
        id: true,
        nama: true,
        formasiJabatan: {
          where: { deletedAt: null },
          select: { satker: { select: { name: true } } },
          take: 5,
        },
        _count: {
          select: { formasiJabatan: { where: { deletedAt: null } } },
        },
      },
    });
    if (!row) return null;
    return {
      id: row.id,
      nama: row.nama,
      satkerPemakai: row.formasiJabatan.map((f) => f.satker.name),
      jumlahFormasi: row._count.formasiJabatan,
    };
  }

  setAktifJabatan(
    id: string,
    aktif: boolean
  ): Promise<{ id: string; aktif: boolean }> {
    return this.prisma.jabatan.update({
      where: { id },
      data: { aktif },
      select: { id: true, aktif: true },
    });
  }

  findAliasRefByAlias(
    alias: string
  ): Promise<{ jabatan: { nama: string } } | null> {
    return this.prisma.jabatanAlias.findUnique({
      where: { alias },
      select: { jabatan: { select: { nama: true } } },
    });
  }

  insertAlias(input: {
    jabatanId: string;
    alias: string;
    sumber: string;
  }): Promise<{ id: string; alias: string }> {
    return withPrismaErrorMapping(() =>
      this.prisma.jabatanAlias.create({
        data: input,
        select: { id: true, alias: true },
      })
    );
  }

  findAliasById(
    aliasId: string
  ): Promise<{ alias: string; jabatan: { nama: string } } | null> {
    return this.prisma.jabatanAlias.findUnique({
      where: { id: aliasId },
      select: { alias: true, jabatan: { select: { nama: true } } },
    });
  }

  async deleteAliasById(aliasId: string): Promise<void> {
    await this.prisma.jabatanAlias.delete({ where: { id: aliasId } });
  }

  findJabatanUntukPengganti(id: string) {
    return this.prisma.jabatan.findUnique({
      where: { id },
      select: { id: true, nama: true, aktif: true, digantikanOlehId: true },
    });
  }

  setPenggantiJabatan(id: string, penggantiId: string | null) {
    return this.prisma.jabatan.update({
      where: { id },
      data: { digantikanOlehId: penggantiId },
      select: { id: true, digantikanOlehId: true },
    });
  }
}
