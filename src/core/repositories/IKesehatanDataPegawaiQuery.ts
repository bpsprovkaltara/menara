import type { JenisJabatan } from "@/generated/prisma/enums";

/**
 * Baris pegawai beserta relasi kesehatan data yang dibutuhkan use case.
 * Struktural — baris hasil query Prisma dengan include yang sama
 * memenuhinya langsung.
 */
export interface PegawaiHealthRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  unitKerjaId: string;
  unitKerja: { name: string };
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  golonganId: string | null;
  golonganRef: { kode: string } | null;
  tmtCpns: Date | null;
  tmtGolongan: Date | null;
  tmtJabatan: Date | null;
  profilPengembangan: { id: string } | null;
  userAkun: { id: string; isActive: boolean; deletedAt: Date | null } | null;
  _count: { penetapanPak: number; akBulanan: number };
}

/** Filter pembacaan baris kesehatan data (semua opsional kecuali tahun). */
export interface KesehatanDataPegawaiQueryFilter {
  tahun: number;
  satkerId?: string;
  search?: string;
}

/**
 * Port pembacaan data kesehatan pegawai. Implementasi Prisma ada di
 * infrastructure/database/repositories/.
 */
export interface IKesehatanDataPegawaiQuery {
  findHealthRows(
    filter: KesehatanDataPegawaiQueryFilter
  ): Promise<PegawaiHealthRow[]>;
}
