/**
 * Port read-side khusus halaman /perencanaan/* — query tampilan yang
 * melintasi agregat (formasi + kebutuhan + penugasan + pegawai) dan tidak
 * cocok dipaksa ke repository aggregate tunggal. Precedent: IPegawaiDetailQuery.
 */

import type {
  JenisJabatan,
  StatusPegawai,
  StatusPengisian,
  StatusKepegawaian,
} from "@/generated/prisma/enums";

export interface FormasiHeaderRow {
  id: string;
  satkerId: string;
  jabatanId: string;
  satkerNama: string;
  satkerKodeBps: string | null;
  jabatanNama: string;
  jenisJabatan: JenisJabatan;
  jenjangNama: string | null;
}

export interface KebutuhanTahunRow {
  id: string;
  tahun: number;
  kebutuhan: number;
  detail: { jenjangNama: string; jumlah: number }[];
}

export interface PenugasanFormasiRow {
  id: string;
  pegawaiId: string;
  pegawaiNama: string;
  pegawaiNip: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

/** Baris untuk classifyWorkforceSnapshot — deteksi konflik multi-penugasan. */
export interface PenugasanAktualRow {
  id: string;
  pegawaiId: string;
  formasiJabatanId: string;
  tglMulai: Date | null;
  tglSelesai: Date | null;
  pegawai: {
    id: string;
    unitKerjaId: string;
    status: StatusPegawai;
    deletedAt: Date | null;
    statusKepegawaian: StatusKepegawaian | null;
  };
  formasiJabatan: { id: string; satkerId: string };
}

export interface JabatanKatalogRow {
  id: string;
  nama: string;
  jenisJabatan: JenisJabatan;
  jenjangNama: string | null;
}

export interface KebutuhanExistingRow {
  tahun: number;
  kebutuhan: number;
  detail: { jenjangJabatanId: string; jumlah: number }[];
}

export interface FormasiLabelRow {
  id: string;
  jabatanNama: string;
  satkerNama: string;
}

export interface PegawaiRencanaRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  unitKerjaNama: string;
}

export interface PegawaiRencanaPageFilter {
  satkerIds?: string[];
  jabatan?: string;
  ids?: string[];
  search?: string;
  skip: number;
  take: number;
}

export interface PegawaiNipOption {
  id: string;
  namaLengkap: string;
  nip: string;
}

export interface IPerencanaanPageQuery {
  findFormasiHeader(formasiId: string): Promise<FormasiHeaderRow | null>;
  findKebutuhanPaged(
    formasiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: KebutuhanTahunRow[]; total: number }>;
  findPenugasanPaged(
    formasiId: string,
    skip: number,
    take: number
  ): Promise<{ rows: PenugasanFormasiRow[]; total: number }>;
  findPenugasanAktual(formasiId: string): Promise<PenugasanAktualRow[]>;
  /** Katalog jabatan aktif untuk pilihan form edit formasi. */
  listJabatanKatalogAktif(): Promise<JabatanKatalogRow[]>;
  /** Prefill kebutuhan untuk (formasi, tahun). */
  findKebutuhanExisting(
    formasiId: string,
    tahun: number
  ): Promise<KebutuhanExistingRow | null>;
  /** Opsi jenjang urut kategori lalu koefisien — urutan ABK, bukan alfabetis. */
  listJenjangPerencanaan(): Promise<{ id: string; nama: string }[]>;
  /** Pegawai aktif di satker tanpa penugasan aktif — kandidat penugasan. */
  findPegawaiTanpaPenugasanAktif(
    satkerId: string
  ): Promise<PegawaiNipOption[]>;
  findSatkerOptionsByIds(ids: string[]): Promise<{ id: string; nama: string }[]>;
  findFormasiLabels(ids: string[]): Promise<FormasiLabelRow[]>;
  findPegawaiRencanaPage(
    filter: PegawaiRencanaPageFilter
  ): Promise<{ rows: PegawaiRencanaRow[]; total: number }>;
  /** Nilai teks `Pegawai.jabatan` unik (opsi filter rencana). */
  listDistinctJabatan(satkerIds?: string[]): Promise<string[]>;
  listPegawaiAktifNip(): Promise<PegawaiNipOption[]>;
  listFormasiAktifOptions(): Promise<FormasiLabelRow[]>;
}
