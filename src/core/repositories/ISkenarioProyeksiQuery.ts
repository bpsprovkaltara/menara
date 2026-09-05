/**
 * Modul: Port query skenario proyeksi.
 * Tanggung jawab: Kontrak baca untuk perhitungan dan penyimpanan skenario
 * proyeksi — pegawai + jenjang/golongan, PAK terbaru sebelum cutoff, predikat
 * SKP, AK bulanan aktual, dan periode KP aktif. Simpan skenario tetap lewat
 * ISkenarioProyeksiRepository.
 */

export interface PegawaiSkenarioRow {
  id: string;
  namaLengkap: string;
  jenjangJabatan: { koefisienTahunan: number | null } | null;
  golonganRef: { batasAtas: number | null } | null;
}

/** Baris PAK — kompatibel struktural dengan PakAnchorLike. */
export interface PenetapanSkenarioRow {
  nilaiPakLama: number;
  nilaiAkIntegrasi: number;
  nilaiAkKumulatif?: number | null;
  targetAkSnapshot?: number | null;
  koefisienTahunanSnapshot?: number | null;
  golonganKodeSnapshot?: string | null;
  jenjangNamaSnapshot?: string | null;
}

export interface PredikatSkpRow {
  id: string;
  nama: string;
  pengali: number;
}

export interface PeriodeKpAktifRow {
  id: string;
  nama: string;
  tahun: number;
  tanggalEfektif: Date;
}

export interface ISkenarioProyeksiQuery {
  /** Pegawai non-deleted untuk id yang diminta; id tak ada absen dari hasil. */
  findPegawaiUntukSkenario(pegawaiIds: string[]): Promise<PegawaiSkenarioRow[]>;
  /**
   * PAK terbaru tiap pegawai dengan periodeAkhir < sebelum, terurut
   * pegawaiId asc lalu periodeAkhir desc — baris pertama per pegawai
   * adalah yang terbaru.
   */
  findPenetapanTerbaruSebelum(
    pegawaiIds: string[],
    sebelum: Date
  ): Promise<Array<PenetapanSkenarioRow & { pegawaiId: string; golongan: { batasAtas: number | null } | null }>>;
  findPredikatSkp(id: string): Promise<PredikatSkpRow | null>;
  /** Hanya pasangan (id, pengali) untuk resolusi detail CUSTOM_BULANAN. */
  findPengaliPredikat(ids: string[]): Promise<Array<{ id: string; pengali: number }>>;
  findAkBulananPegawai(
    pegawaiId: string
  ): Promise<Array<{ tahun: number; bulan: number; akFinal: number }>>;
  findPeriodeAktif(): Promise<PeriodeKpAktifRow[]>;
  /** Existence check pegawai non-deleted. */
  pegawaiAda(pegawaiId: string): Promise<boolean>;
}
