/**
 * Modul: Port store usulan kenaikan pangkat.
 * Tanggung jawab: Kontrak baca yang dibutuhkan use case usulan KP (pegawai,
 * golongan, PAK, AK bulanan, periode) plus mutasi usulan yang wajib satu
 * transaksi dengan riwayat status dan audit log. Implementasi konkret
 * menjamin atomicity; use case hanya memutuskan apa yang ditulis.
 */

import type { UsulanKenaikanPangkat } from "@/core/entities/UsulanKenaikanPangkat";
import type {
  StatusDokumen,
  StatusUjiKompetensi,
  StatusUsulan,
} from "@/generated/prisma/enums";

export interface PegawaiUntukUsulanRow {
  nip: string;
  namaLengkap: string;
  golonganId: string | null;
  /** Kolom teks golongan lama pada roster pegawai (bukan relasi). */
  golonganKode: string | null;
}

export interface GolonganRow {
  id: string;
  kode: string;
  /** `null` untuk golongan PPPK — angka kredit tidak berlaku di sana. */
  batasAtas: number | null;
}

/** Baris PAK terbaru — kompatibel struktural dengan PakAnchorLike. */
export interface PakUntukAkRow {
  periodeAkhir: Date | null;
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  nilaiAkKumulatif?: number | null;
  targetAkSnapshot?: number | null;
  koefisienTahunanSnapshot?: number | null;
  golonganKodeSnapshot?: string | null;
  jenjangNamaSnapshot?: string | null;
}

export interface PeriodeKpRow {
  id: string;
  tahun: number;
  tanggalEfektif: Date;
  nama: string;
}

/** Patch kondisional — field hanya ditulis bila nilainya bukan `undefined`. */
export interface UsulanPatchData {
  periodeId?: string | null;
  golonganAwalId?: string | null;
  golonganTujuanId?: string | null;
  akSaatUsul?: number;
  statusAk?: boolean;
  statusDokumen?: StatusDokumen;
  statusUjiKompetensi?: StatusUjiKompetensi;
  statusUsulan?: StatusUsulan;
  catatanVerifikator?: string | null;
  updatedBy?: string | null;
}

export interface UsulanStatusData {
  statusUsulan: StatusUsulan;
  akSaatUsul: number;
  statusAk: boolean;
  /** Hanya ditulis bila nilainya bukan `undefined` (null = hapus catatan). */
  catatanVerifikator?: string | null;
  updatedBy: string | null;
}

export interface StatusRiwayatInput {
  fromStatus: StatusUsulan;
  toStatus: StatusUsulan;
  actorId: string | null;
  catatan: string | null;
}

export interface UsulanAuditInput {
  action: "UPDATE" | "STATUS";
  actorId: string | null;
  before?: object | null;
  after?: object | null;
}
export interface UsulanKenaikanPangkatFilter {
  pegawaiId?: string;
  statusUsulan?: StatusUsulan;
  /** Scope KEPALA (subtree) — join ke pegawai.unitKerjaId. */
  unitKerjaIds?: string[];
  page?: number;
  limit?: number;
}

export interface CreateUsulanDTO {
  id: string;
  pegawaiId: string;
  periodeId: string | null;
  golonganAwalId: string | null;
  golonganTujuanId: string | null;
  akSaatUsul: number;
  statusAk: boolean;
  statusDokumen: StatusDokumen;
  statusUjiKompetensi: StatusUjiKompetensi;
  statusUsulan: StatusUsulan;
  pegawaiNipSnapshot: string;
  pegawaiNamaSnapshot: string;
  golonganAwalKodeSnapshot: string | null;
  golonganTujuanKodeSnapshot: string | null;
  periodeNamaSnapshot: string | null;
  periodeTanggalEfektifSnapshot: Date | null;
  akFormulaVersion: string;
  computedAt: Date;
  catatanVerifikator: string | null;
  createdBy: string | null;
}

export interface IUsulanKpStore {
  findById(id: string): Promise<UsulanKenaikanPangkat | null>;
  findAll(
    filter: UsulanKenaikanPangkatFilter
  ): Promise<{ data: UsulanKenaikanPangkat[]; total: number }>;
  /** Count usulan aktif (non-terminal) milik seorang pegawai. */
  countActive(pegawaiId: string): Promise<number>;
  create(dto: CreateUsulanDTO): Promise<UsulanKenaikanPangkat>;
  delete(id: string): Promise<void>;

  findPegawaiUntukUsulan(pegawaiId: string): Promise<PegawaiUntukUsulanRow | null>;
  /** `null` = pegawai tidak ada. */
  findUnitKerjaPegawai(
    pegawaiId: string
  ): Promise<string | null>;
  findGolongan(id: string): Promise<GolonganRow | null>;
  /** Golongan berikutnya dengan batasBawah terkecil >= batasAtasGte. */
  findNextGolongan(
    batasAtasGte: number,
    notId: string
  ): Promise<{ id: string; kode: string } | null>;
  /** Jenjang AK fungsional untuk kode golongan; `null` = tidak ada baris. */
  findJenjangAkFungsional(golonganKode: string): Promise<string | null>;
  findPeriodeAktif(): Promise<PeriodeKpRow[]>;
  findPeriode(id: string): Promise<{ nama: string; tanggalEfektif: Date } | null>;
  /** targetAkSnapshot dari PAK terbaru pegawai (tanpa batas waktu). */
  findLatestTargetAkSnapshot(pegawaiId: string): Promise<number | null>;
  /** PAK terbaru dengan periodeAkhir <= sampai. */
  findLatestPakSampai(pegawaiId: string, sampai: Date): Promise<PakUntukAkRow | null>;
  findAkBulananSetelah(
    pegawaiId: string,
    tahun: number,
    bulanMulai: number
  ): Promise<Array<{ akFinal: number }>>;
  countPenetapanPak(pegawaiId: string): Promise<number>;

  /** Update patch + audit UPDATE dalam satu transaksi; balikkan entitas terbarui. */
  updateDenganAudit(
    usulanId: string,
    data: UsulanPatchData,
    audit: UsulanAuditInput
  ): Promise<UsulanKenaikanPangkat>;
  /**
   * Update status (hanya bila status masih `expectedFromStatus`) + riwayat
   * (bila non-null) + audit STATUS dalam satu transaksi. `null` = status
   * sudah berubah konkuren — pemanggil memetakan konflik, tidak ada yang
   * tertulis.
   */
  ubahStatusDenganRiwayatAudit(
    usulanId: string,
    expectedFromStatus: StatusUsulan,
    data: UsulanStatusData,
    riwayat: StatusRiwayatInput | null,
    audit: UsulanAuditInput
  ): Promise<UsulanKenaikanPangkat | null>;
}
