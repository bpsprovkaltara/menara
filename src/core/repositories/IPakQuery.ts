import type {
  AuditAction,
  JenisJabatan,
  SumberAk,
  SumberDataPak,
  StatusDokumen,
  StatusUjiKompetensi,
  StatusUsulan,
} from "@/generated/prisma/enums";
import type { PakAnchorLike } from "@/core/use-cases/pak/resolve-pak-anchor";

// ── Baris bersama ───────────────────────────────────────────────────────────

/** Baris pegawai + relasi yang dipakai proyeksi PAK (jenjang/golongan). */
export interface PakPegawaiAnchorRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jenisJabatan: JenisJabatan;
  jenjangJabatan: { nama: string; koefisienTahunan: number } | null;
  golonganRef: { kode: string; batasAtas: number | null } | null;
}

/** Baris penetapan PAK — field jangkar + proyeksi golongan. */
export interface PakPenetapanRow extends PakAnchorLike {
  id: string;
  tanggalPak: Date;
  periodeAkhir: Date;
  basisAk: string;
  sumberData: SumberDataPak;
  sourceRow: number | null;
  bahanDinilai: string | null;
  golongan: { kode: string; batasAtas: number | null } | null;
}

export interface PakAkBulananRingkasRow {
  bulan: number;
  akFinal: number;
}

export interface PakPeriodeKpRow {
  id: string;
  nama: string;
  tahun: number;
  tanggalEfektif: Date;
}

export interface PakPredikatRow {
  nama: string;
  pengali: number;
}

/** Opsi predikat SKP utk simulasi/AK manual — termasuk pengali. */
export interface PakPredikatOpsiRow {
  id: string;
  nama: string;
  pengali: number;
}

// ── DaftarKenaikanPangkat ───────────────────────────────────────────────────

export interface PakDaftarPegawaiRow extends PakPegawaiAnchorRow {
  penetapanPak: PakPenetapanRow[];
  akBulanan: PakAkBulananRingkasRow[];
}

// ── RingkasanKenaikanPangkat ────────────────────────────────────────────────

export interface PakRingkasanPegawaiRow {
  id: string;
  jenjangJabatan: { koefisienTahunan: number } | null;
  golonganRef: { batasAtas: number | null } | null;
  penetapanPak: Array<
    Pick<PakAnchorLike,
      | "nilaiAkKumulatif"
      | "nilaiPakLama"
      | "nilaiAkIntegrasi"
      | "targetAkSnapshot"
      | "koefisienTahunanSnapshot"
    > & { golongan: { batasAtas: number | null } | null }
  >;
  akBulanan: PakAkBulananRingkasRow[];
  usulanKenaikanPangkat: Array<{
    statusDokumen: StatusDokumen;
    statusUjiKompetensi: StatusUjiKompetensi;
    statusUsulan: StatusUsulan;
  }>;
}

// ── ProfilKenaikanPangkat ───────────────────────────────────────────────────

export interface PakPegawaiHeaderRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jenisJabatan: JenisJabatan;
  unitKerja: { name: string };
  jenjangJabatan: { nama: string } | null;
  golonganRef: { kode: string } | null;
}

export interface PakAkBulananDetailRow {
  id: string;
  bulan: number;
  sumberAk: SumberAk;
  akManual: number | null;
  akFinal: number;
  predikatSkp: { nama: string } | null;
}

export interface PakRiwayatAkRow {
  id: string;
  entity: string;
  entityId: string;
  action: AuditAction;
  occurredAt: Date;
}

export interface PakUsulanRow {
  id: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: StatusDokumen;
  statusUjiKompetensi: StatusUjiKompetensi;
  statusUsulan: StatusUsulan;
  catatanVerifikator: string | null;
  createdAt: Date;
  pegawai: { namaLengkap: string; nip: string };
  golonganAwal: { kode: string } | null;
  golonganTujuan: { kode: string } | null;
  periode: { nama: string } | null;
}

// ── Halaman daftar PAK per pegawai ──────────────────────────────────────────

/** Baris daftar PAK per pegawai — read-model siap tampil (tanpa PII lain). */
export interface PakPegawaiPageRow {
  id: string;
  namaLengkap: string;
  nip: string;
  jenjangNama: string | null;
  golonganKode: string | null;
  /** Teks golongan lama di roster — fallback bila belum terelasi. */
  golonganTeks: string;
  pakTerakhir: { nilaiAkKumulatif: number; tanggalPak: Date } | null;
  jumlahAkBulananTahun: number;
}

export interface PakRingkasanPegawaiPage {
  totalPegawai: number;
  totalPunyaPak: number;
  totalAkTahun: number;
}

/**
 * Port pembacaan data PAK/kenaikan pangkat untuk HitungProyeksiPAK,
 * DaftarKenaikanPangkat, RingkasanKenaikanPangkat, dan ProfilKenaikanPangkat.
 * Semua metode read-only. Implementasi Prisma ada di
 * infrastructure/database/repositories/.
 */
export interface IPakQuery {
  // ── HitungProyeksiPAK
  findPegawaiAnchor(pegawaiId: string): Promise<PakPegawaiAnchorRow | null>;
  findPenetapanAnchorTerbaru(
    pegawaiId: string,
    periodeAkhirSebelum: Date
  ): Promise<PakPenetapanRow | null>;
  findPeriodeKpAktif(): Promise<PakPeriodeKpRow[]>;
  findPredikatById(id: string): Promise<PakPredikatRow | null>;
  findAkBulananTahun(
    pegawaiId: string,
    tahun: number
  ): Promise<PakAkBulananRingkasRow[]>;
  findPredikatBaik(): Promise<PakPredikatRow | null>;

  // ── DaftarKenaikanPangkat
  loadDaftarKenaikan(tahun: number): Promise<PakDaftarPegawaiRow[]>;

  // ── RingkasanKenaikanPangkat
  loadRingkasanJf(tahun: number): Promise<PakRingkasanPegawaiRow[]>;

  // ── ProfilKenaikanPangkat
  findPegawaiHeader(pegawaiId: string): Promise<PakPegawaiHeaderRow | null>;
  findPenetapanPage(
    pegawaiId: string,
    skip: number,
    take: number
  ): Promise<PakPenetapanRow[]>;
  countPenetapan(pegawaiId: string): Promise<number>;
  findAkBulananDetail(
    pegawaiId: string,
    tahun: number
  ): Promise<PakAkBulananDetailRow[]>;
  listGolonganOptions(): Promise<Array<{ id: string; kode: string }>>;
  listPredikatOptions(): Promise<PakPredikatOpsiRow[]>;
  findUsulanByPegawai(pegawaiId: string): Promise<PakUsulanRow[]>;
  listPeriodeAktifOptions(): Promise<Array<{ id: string; nama: string }>>;
  findRiwayatAk(
    akBulananIds: string[]
  ): Promise<PakRiwayatAkRow[]>;

  // ── Halaman usulan kenaikan pangkat
  findUsulanPage(filter: {
    statusUsulan?: StatusUsulan;
    skip: number;
    take: number;
  }): Promise<{ rows: PakUsulanRow[]; total: number }>;
  countUsulanByStatus(): Promise<
    Array<{ statusUsulan: StatusUsulan; count: number }>
  >;

  // ── Halaman daftar PAK per pegawai
  findPakPegawaiPage(input: {
    search?: string;
    unitKerjaId?: string;
    tahun: number;
    skip: number;
    take: number;
  }): Promise<{ rows: PakPegawaiPageRow[]; total: number }>;
  hitungRingkasanPakPegawai(
    tahun: number
  ): Promise<PakRingkasanPegawaiPage>;

  // ── Simulasi skenario proyeksi
  /** Penetapan PAK terbaru seorang pegawai urut tanggalPak desc — jangkar simulasi. */
  findPenetapanTerbaru(pegawaiId: string): Promise<PakPenetapanRow | null>;
}
