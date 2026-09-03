/**
 * Modul: Core use-cases: KatalogJabatan.ts
 * Tanggung jawab: Baca dan kelola katalog jabatan kanonis beserta aliasnya.
 *
 * Katalog ini yang membuat "Statistisi Ahli Pertama" jadi satu hal, bukan enam
 * string terpisah di enam satker. Karena itu ia harus bisa dikelola dari UI —
 * kalau menambah jabatan atau ejaan baru butuh migrasi, orang akan kembali
 * mengetik nama bebas dan masalahnya terulang.
 */

import { ConflictError, NotFoundError, ValidationError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { JenisJabatan, PrismaClient } from "@/generated/prisma/client";
import {
  deriveJenisJabatan,
  deriveJenjang,
  deriveKepalaSatker,
  deriveRumpunJabatan,
  kandidatNamaJabatan,
  normalisasiAlias,
} from "@/shared/utils/jabatan";

export interface JabatanRingkas {
  id: string;
  nama: string;
  /** Nama tanpa jenjang — kunci pengelompokan per bidang keahlian. */
  rumpun: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: string | null;
  /** Ditandai sebagai jabatan kepala satuan kerja — turunan katalog, read-only di UI. */
  kepalaSatker: boolean;
  aktif: boolean;
  /** Berapa kursi memakai jabatan ini — penentu boleh/tidaknya dinonaktifkan. */
  jumlahFormasi: number;
  jumlahPegawai: number;
  alias: Array<{ id: string; alias: string; sumber: string }>;
}

export class ListKatalogJabatan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    filter: { search?: string } = {}
  ): Promise<Result<JabatanRingkas[], DomainError>> {
    const search = filter.search?.trim();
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
        kepalaSatker: true,
        aktif: true,
        jenjangJabatan: { select: { nama: true } },
        alias: {
          select: { id: true, alias: true, sumber: true },
          orderBy: { alias: "asc" },
        },
        _count: { select: { formasiJabatan: true, pegawai: true } },
      },
      // Diurutkan per rumpun lebih dulu supaya jenjang satu bidang keahlian
      // berdampingan — itu bentuk yang dipakai orang saat membaca struktur.
      orderBy: [{ rumpun: "asc" }, { nama: "asc" }],
    });

    return ok(
      rows.map((row) => ({
        id: row.id,
        nama: row.nama,
        rumpun: row.rumpun,
        jenisJabatan: row.jenisJabatan,
        jenjangJabatan: row.jenjangJabatan?.nama ?? null,
        kepalaSatker: row.kepalaSatker,
        aktif: row.aktif,
        jumlahFormasi: row._count.formasiJabatan,
        jumlahPegawai: row._count.pegawai,
        alias: row.alias,
      }))
    );
  }
}

export interface BuatJabatanInput {
  nama: string;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  jenisJabatan?: JenisJabatan;
  /** Kosongkan untuk diturunkan dari nama; isi untuk mengoreksi turunannya. */
  kepalaSatker?: boolean;
}

export class BuatJabatan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(input: BuatJabatanInput): Promise<Result<{ id: string }, DomainError>> {
    const nama = kandidatNamaJabatan(input.nama);
    if (!nama) {
      return err(
        new ValidationError(
          `"${input.nama}" bukan nama jabatan — teks seperti "Staf" atau "Fungsional Umum" adalah keterangan, bukan jabatan.`
        )
      );
    }

    const bentrok = await this.prisma.jabatan.findUnique({ where: { nama } });
    if (bentrok) {
      return err(new ConflictError(`Jabatan "${nama}" sudah ada di katalog.`));
    }

    const jenjangNama = deriveJenjang(nama);
    const jenjang = jenjangNama
      ? await this.prisma.jenjangJabatan.findUnique({
          where: { nama: jenjangNama },
          select: { id: true },
        })
      : null;

    const dibuat = await this.prisma.$transaction(async (tx) => {
      const row = await tx.jabatan.create({
        data: {
          nama,
          rumpun: deriveRumpunJabatan(nama),
          jenisJabatan: input.jenisJabatan ?? deriveJenisJabatan(nama),
          jenjangJabatanId: jenjang?.id ?? null,
          kepalaSatker: input.kepalaSatker ?? deriveKepalaSatker(nama),
        },
        select: { id: true },
      });
      // Nama kanonis selalu jadi alias dirinya sendiri, supaya resolusi impor
      // hanya punya satu jalur.
      await tx.jabatanAlias.create({
        data: { jabatanId: row.id, alias: normalisasiAlias(nama), sumber: "manual" },
      });
      return row;
    });

    return ok(dibuat);
  }
}

export class UbahAktifJabatan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    id: string,
    aktif: boolean
  ): Promise<Result<{ id: string; aktif: boolean }, DomainError>> {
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
        _count: { select: { formasiJabatan: true } },
      },
    });
    if (!row) return err(new NotFoundError(`Jabatan "${id}" tidak ditemukan.`));

    // Menonaktifkan jabatan yang masih dipakai ditolak, dengan menyebut siapa
    // pemakainya — bukan cascade, dan bukan penolakan tanpa penjelasan.
    if (!aktif && row.formasiJabatan.length > 0) {
      const satker = [
        ...new Set(row.formasiJabatan.map((f) => f.satker.name)),
      ].join(", ");
      return err(
        new ConflictError(
          `Jabatan "${row.nama}" masih dipakai ${row._count.formasiJabatan} formasi (${satker}). ` +
            "Pindahkan atau hapus formasi itu lebih dulu."
        )
      );
    }

    const hasil = await this.prisma.jabatan.update({
      where: { id },
      data: { aktif },
      select: { id: true, aktif: true },
    });
    return ok(hasil);
  }
}

export class TambahAliasJabatan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    jabatanId: string,
    aliasMentah: string
  ): Promise<Result<{ id: string; alias: string }, DomainError>> {
    const alias = normalisasiAlias(aliasMentah);
    if (!alias) return err(new ValidationError("Alias tidak boleh kosong."));

    const jabatan = await this.prisma.jabatan.findUnique({
      where: { id: jabatanId },
      select: { id: true },
    });
    if (!jabatan) {
      return err(new NotFoundError(`Jabatan "${jabatanId}" tidak ditemukan.`));
    }

    const bentrok = await this.prisma.jabatanAlias.findUnique({
      where: { alias },
      select: { jabatan: { select: { nama: true } } },
    });
    if (bentrok) {
      return err(
        new ConflictError(
          `Alias "${alias}" sudah menunjuk jabatan "${bentrok.jabatan.nama}".`
        )
      );
    }

    const dibuat = await this.prisma.jabatanAlias.create({
      data: { jabatanId, alias, sumber: "manual" },
      select: { id: true, alias: true },
    });
    return ok(dibuat);
  }
}

export class HapusAliasJabatan {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(aliasId: string): Promise<Result<null, DomainError>> {
    const row = await this.prisma.jabatanAlias.findUnique({
      where: { id: aliasId },
      select: { alias: true, jabatan: { select: { nama: true } } },
    });
    if (!row) return err(new NotFoundError(`Alias "${aliasId}" tidak ditemukan.`));

    // Alias yang sama dengan nama kanonisnya adalah jalur resolusi utama;
    // menghapusnya membuat impor berikutnya gagal mengenali jabatan itu.
    if (row.alias === normalisasiAlias(row.jabatan.nama)) {
      return err(
        new ConflictError(
          "Alias ini adalah bentuk kanonis jabatannya dan tidak bisa dihapus."
        )
      );
    }

    await this.prisma.jabatanAlias.delete({ where: { id: aliasId } });
    return ok(null);
  }
}
