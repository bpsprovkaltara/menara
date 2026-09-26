import type { JenisJabatan } from "@/generated/prisma/enums";

/** Baris katalog jabatan untuk daftar, beserta alias dan jumlah pemakaian. */
export interface KatalogJabatanRow {
  id: string;
  nama: string;
  rumpun: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: string | null;
  pimpinanUnit: boolean;
  digantikanOleh: { id: string; nama: string } | null;
  aktif: boolean;
  jumlahFormasi: number;
  jumlahPegawai: number;
  alias: Array<{ id: string; alias: string; sumber: string }>;
}

/** Baris ringkas untuk memeriksa aturan penggantian nomenklatur. */
export interface JabatanPenggantiRow {
  id: string;
  nama: string;
  aktif: boolean;
  digantikanOlehId: string | null;
}

/** Data lengkap untuk membuat jabatan beserta alias kanonisnya secara atomik. */
export interface JabatanBaruInput {
  nama: string;
  rumpun: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  pimpinanUnit: boolean;
  /** Nama kanonis yang sudah dinormalkan — selalu jadi alias pertama. */
  aliasKanonis: string;
}

/** Ringkasan pemakaian jabatan oleh formasi (maksimal 5 satker teratas). */
export interface PemakaianJabatanRow {
  id: string;
  nama: string;
  satkerPemakai: string[];
  jumlahFormasi: number;
}

/**
 * Port penyimpanan katalog jabatan. Pembuatan jabatan + alias kanonis harus
 * atomik (satu transaksi) — dijamin implementasi, bukan pemanggil.
 * Implementasi Prisma ada di infrastructure/database/repositories/.
 */
export interface IKatalogJabatanStore {
  listJabatan(search?: string): Promise<KatalogJabatanRow[]>;
  findJabatanByNama(nama: string): Promise<{ id: string } | null>;
  findJabatanById(id: string): Promise<{ id: string } | null>;
  findJenjangIdByNama(nama: string): Promise<{ id: string } | null>;
  insertJabatanDenganAlias(input: JabatanBaruInput): Promise<{ id: string }>;
  findPemakaianJabatan(id: string): Promise<PemakaianJabatanRow | null>;
  setAktifJabatan(
    id: string,
    aktif: boolean
  ): Promise<{ id: string; aktif: boolean }>;
  findAliasRefByAlias(
    alias: string
  ): Promise<{ jabatan: { nama: string } } | null>;
  insertAlias(input: {
    jabatanId: string;
    alias: string;
    sumber: string;
  }): Promise<{ id: string; alias: string }>;
  findAliasById(
    aliasId: string
  ): Promise<{ alias: string; jabatan: { nama: string } } | null>;
  deleteAliasById(aliasId: string): Promise<void>;
  findJabatanUntukPengganti(id: string): Promise<JabatanPenggantiRow | null>;
  setPenggantiJabatan(
    id: string,
    penggantiId: string | null
  ): Promise<{ id: string; digantikanOlehId: string | null }>;
}
