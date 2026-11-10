import type {
  JenisJabatan,
  KategoriJenjang,
  StatusKepegawaian,
  StatusPegawai,
} from "@/generated/prisma/enums";
import type { FormasiJabatanProps } from "@/core/entities/FormasiJabatan";

// ── RekapSelisih ────────────────────────────────────────────────────────────

export interface AbkKebutuhanRow {
  tahun: number;
  kebutuhan: number;
  formasiJabatan: {
    id: string;
    satker: { id: string; name: string; kodeBps: string | null };
  };
}

export interface AbkPegawaiRow {
  id: string;
  nip: string;
  unitKerjaId: string;
  status: StatusPegawai;
  statusKepegawaian: StatusKepegawaian | null;
  deletedAt: Date | null;
}

export interface AbkFormasiRow {
  id: string;
  satkerId: string;
}

export interface AbkPenugasanRow {
  id: string;
  pegawaiId: string;
  formasiJabatanId: string;
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

/** Dataset rekap dan observasi konflik dalam snapshot baca yang sama. */
export interface AbkRekapData {
  kebutuhan: AbkKebutuhanRow[];
  pegawai: AbkPegawaiRow[];
  formasi: AbkFormasiRow[];
  penugasan: AbkPenugasanRow[];
  conflicts: Array<{ pegawaiId: string }>;
}

export interface AbkRekapFilter {
  satkerId?: string;
  /** Scope KEPALA (subtree) — dipakai di samping `satkerId`. */
  satkerIds?: string[];
}

// ── RekomendasiPenugasan ────────────────────────────────────────────────────

/** Baris formasi + proyeksi katalog jabatan — input `FormasiJabatan.reconstitute`. */
export type RekomendasiFormasiRow = FormasiJabatanProps;

export interface RekomendasiKandidatRow {
  id: string;
  unitKerjaId: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jabatanPenugasan: string | null;
  jenisJabatan: JenisJabatan;
  jenjangJabatanId: string | null;
  status: StatusPegawai;
  deletedAt: Date | null;
  activeAssignmentCount: number;
}

// ── SaranPromosi ────────────────────────────────────────────────────────────

export interface AbkPegawaiJenjangRow {
  id: string;
  namaLengkap: string;
  nip: string;
  unitKerjaId: string;
  jenjangJabatanId: string;
}

export interface AbkJenjangRow {
  id: string;
  nama: string;
  kategori: KategoriJenjang;
  koefisienTahunan: number;
}

export interface AbkPeriodeTupleRow {
  id: string;
  tahun: number;
  semester: number;
}

export interface AbkRencanaRow {
  pegawaiId: string | null;
  tahun: number;
  periodeId: string | null;
}

export interface AbkFormasiJenjangRow {
  id: string;
  satkerId: string;
  jenjangJabatanId: string;
}

export interface AbkPeriodeKpRow {
  id: string;
  nama: string;
  tahun: number;
  tanggalEfektif: Date;
}

/**
 * Port pembacaan data ABK untuk RekapSelisih, RekomendasiPenugasan, dan
 * SaranPromosi. Semua metode read-only. Implementasi Prisma ada di
 * infrastructure/database/repositories/.
 */
export interface IAbkQuery {
  loadRekapData(filter: AbkRekapFilter): Promise<AbkRekapData>;
  findFormasiUntukRekomendasi(
    formasiJabatanId: string
  ): Promise<RekomendasiFormasiRow | null>;
  findKandidatPenugasan(
    satkerId: string,
    limit: number
  ): Promise<RekomendasiKandidatRow[]>;
  findPegawaiBerjenjang(filter: {
    unitKerjaIds?: string[];
    pegawaiIds?: string[];
  }): Promise<AbkPegawaiJenjangRow[]>;
  listJenjang(): Promise<AbkJenjangRow[]>;
  findPredikatBaikId(): Promise<{ id: string } | null>;
  findPeriodeByTuples(
    tuples: Array<{ tahun: number; semester: number }>
  ): Promise<AbkPeriodeTupleRow[]>;
  findRencanaByPegawaiIds(
    pegawaiIds: string[]
  ): Promise<AbkRencanaRow[]>;
  findFormasiByJenjangDanSatker(
    jenjangJabatanIds: string[],
    satkerIds: string[]
  ): Promise<AbkFormasiJenjangRow[]>;
  findPeriodeKpAktif(): Promise<AbkPeriodeKpRow[]>;
}
