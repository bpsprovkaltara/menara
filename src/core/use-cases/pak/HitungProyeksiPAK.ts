import type { IPakQuery } from "@/core/repositories/IPakQuery";
import {
  hitungProyeksiPak,
  cariPeriodeUsulanTerdekat,
  type ProyeksiBulanan,
  type PeriodeUsulanInfo,
} from "@/shared/utils/pak";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { projectPakAnchor } from "@/core/use-cases/pak-import/project-pak-anchor";
import {
  resolvePakAnchor,
  startOfProjectionYear,
} from "@/core/use-cases/pak/resolve-pak-anchor";

/**
 * Kode data jangkar yang belum tersedia — pasangan terstruktur dari string
 * `keterangan` (yang tetap dipakai untuk tampilan). Konsumen memutuskan
 * CTA/kebutuhan data lewat kode, bukan pencocokan substring.
 */
export type ProyeksiMissingData =
  | "JENJANG_JABATAN"
  | "PENETAPAN_PAK"
  | "PREDIKAT_ASUMSI"
  | "TARGET_AK"
  | "KOEFISIEN_TAHUNAN"
  | "AK_BULANAN"
  | "PREDIKAT_BAIK";

export interface ProyeksiPAKResult {
  pegawaiId: string;
  namaLengkap: string;
  tahun: number;
  /** "ASUMSI" = proyeksi cepat konstan (Mode 1); "AKTUAL" = capaian bulanan (Mode 2). */
  mode: "ASUMSI" | "AKTUAL";
  /** true bila seluruh data jangkar tersedia dan proyeksi dapat dihitung. */
  lengkap: boolean;
  /** Daftar data jangkar yang belum lengkap (kosong bila `lengkap`). */
  keterangan: string[];
  /** Kode terstruktur dari `keterangan` — kosong bila `lengkap`. */
  missingData: ProyeksiMissingData[];
  jenjangNama: string | null;
  golonganKode: string | null;
  /** Predikat asumsi (Mode 1) atau null (Mode 2, predikat bervariasi per bulan). */
  predikatSkp: string | null;
  koefisienTahunan: number | null;
  /** Pengali asumsi (Mode 1) atau null (Mode 2). */
  pengali: number | null;
  nilaiPakAwal: number | null;
  batasAtas: number | null;
  /** Hanya terisi pada Mode 1 (konstan); null pada Mode 2. */
  akSatuTahun: number | null;
  akSatuBulan: number | null;
  proyeksi: ProyeksiBulanan[];
  pakAkhirTahun: number | null;
  bulanKenaikanPangkat: number | null;
  /** Anchor sudah memenuhi target sebelum proyeksi bulan pertama. */
  eligibleAtStart: boolean;
  actualMonths: number;
  forecastMonths: number;
  /** Periode usulan KP terdekat setelah bulan naik; null bila tidak ada. */
  periodeUsulanTerdekat: PeriodeUsulanInfo | null;
}

/**
 * Menghitung proyeksi PAK bulanan satu pegawai untuk satu tahun.
 *
 * Dua mode:
 * - **Mode 1 (asumsiPredikatId diberikan)** — proyeksi cepat konstan: 12 bulan
 *   uniform dari pengali satu predikat (tidak baca AkBulanan). Pakai
 *   `hitungProyeksiPak`.
 * - **Mode 2 (default)** — capaian aktual: baca 12 baris `AkBulanan` tahun
 *   bersangkutan, akumulasi via `hitungProyeksiBulanan`.
 *
 * Data jangkar kurang → `lengkap: false` dengan alasannya (bukan throw).
 */
export class HitungProyeksiPAK {
  constructor(private readonly query: IPakQuery) {}

  async execute(
    pegawaiId: string,
    tahun: number,
    asumsiPredikatId?: string
  ): Promise<Result<ProyeksiPAKResult, DomainError>> {
    const pegawai = await this.query.findPegawaiAnchor(pegawaiId);
    if (!pegawai) {
      return err(
        new NotFoundError(`Pegawai dengan id "${pegawaiId}" tidak ditemukan`)
      );
    }

    const penetapan = await this.query.findPenetapanAnchorTerbaru(
      pegawaiId,
      startOfProjectionYear(tahun)
    );

    const golongan = penetapan?.golongan ?? pegawai.golonganRef;
    const anchor = resolvePakAnchor(penetapan, {
      targetAk: golongan?.batasAtas,
      koefisienTahunan: pegawai.jenjangJabatan?.koefisienTahunan,
      golonganKode: golongan?.kode,
      jenjangNama: pegawai.jenjangJabatan?.nama,
    });
    const koefisienTahunan = anchor?.koefisienTahunan ?? null;
    const nilaiPakAwal = anchor?.nilaiPakAwal ?? null;
    const batasAtas = anchor?.targetAk ?? null;

    const mode: "ASUMSI" | "AKTUAL" = asumsiPredikatId ? "ASUMSI" : "AKTUAL";

    const dasar = {
      pegawaiId,
      namaLengkap: pegawai.namaLengkap,
      tahun,
      mode,
      jenjangNama: anchor?.jenjangNama ?? pegawai.jenjangJabatan?.nama ?? null,
      golonganKode: anchor?.golonganKode ?? golongan?.kode ?? null,
    };

    // Load active KP periods once for recommendation
    const periodeRows = await this.query.findPeriodeKpAktif();
    const periodeItems: PeriodeUsulanInfo[] = periodeRows.map((r) => ({
      id: r.id,
      nama: r.nama,
      tahun: r.tahun,
      bulan: r.tanggalEfektif.getMonth() + 1,
      tanggalEfektif: r.tanggalEfektif,
    }));

    // ── Mode 1: proyeksi cepat konstan ───────────────────────────────────────
    if (asumsiPredikatId) {
      const predikat = await this.query.findPredikatById(asumsiPredikatId);
      const pengali = predikat?.pengali ?? null;

      const keterangan: string[] = [];
      const missingData: ProyeksiMissingData[] = [];
      if (koefisienTahunan == null) {
        keterangan.push("Jenjang jabatan pegawai belum diisi");
        missingData.push("JENJANG_JABATAN");
      }
      if (penetapan == null) {
        keterangan.push("Penetapan PAK belum ada");
        missingData.push("PENETAPAN_PAK");
      }
      if (predikat == null) {
        keterangan.push("Predikat asumsi tidak ditemukan");
        missingData.push("PREDIKAT_ASUMSI");
      }
      if (batasAtas == null) {
        keterangan.push("Target AK anchor belum tersedia");
        missingData.push("TARGET_AK");
      }

      const base1 = {
        ...dasar,
        predikatSkp: predikat?.nama ?? null,
        koefisienTahunan,
        pengali,
        nilaiPakAwal,
        batasAtas,
      };

      if (
        koefisienTahunan == null ||
        pengali == null ||
        nilaiPakAwal == null ||
        batasAtas == null
      ) {
        return ok({
          ...base1,
          lengkap: false,
          keterangan,
          missingData,
          akSatuTahun: null,
          akSatuBulan: null,
          proyeksi: [],
          pakAkhirTahun: null,
          bulanKenaikanPangkat: null,
          eligibleAtStart: false,
          actualMonths: 0,
          forecastMonths: 0,
          periodeUsulanTerdekat: null,
        });
      }

      const hasil = hitungProyeksiPak({
        nilaiPakAwal,
        koefisienTahunan,
        pengali,
        batasAtas,
      });
      const eligibleAtStart = nilaiPakAwal >= batasAtas;
      const bulanKenaikanPangkat = eligibleAtStart
        ? null
        : hasil.bulanKenaikanPangkat;
      const periodeUsulanTerdekat1 = eligibleAtStart || bulanKenaikanPangkat
        ? cariPeriodeUsulanTerdekat(
            eligibleAtStart
              ? { tahun: tahun - 1, bulan: 12 }
              : { tahun, bulan: bulanKenaikanPangkat! },
            periodeItems
          )
        : null;
      return ok({
        ...base1,
        lengkap: true,
        keterangan: [],
        missingData: [],
        ...hasil,
        bulanKenaikanPangkat,
        eligibleAtStart,
        actualMonths: 0,
        forecastMonths: 12,
        periodeUsulanTerdekat: periodeUsulanTerdekat1,
      });
    }

    // ── Mode 2: capaian aktual per bulan ──────────────────────────────────────
    const akRows = await this.query.findAkBulananTahun(pegawaiId, tahun);
    const predikatBaik = await this.query.findPredikatBaik();
    const keterangan: string[] = [];
    const missingData: ProyeksiMissingData[] = [];
    if (penetapan == null) {
      keterangan.push("Penetapan PAK belum ada");
      missingData.push("PENETAPAN_PAK");
    }
    if (koefisienTahunan == null) {
      keterangan.push("Koefisien tahunan anchor belum tersedia");
      missingData.push("KOEFISIEN_TAHUNAN");
    }
    if (batasAtas == null) {
      keterangan.push("Target AK anchor belum tersedia");
      missingData.push("TARGET_AK");
    }
    if (akRows.length === 0) {
      keterangan.push(`Capaian AK bulanan tahun ${tahun} belum ada`);
      missingData.push("AK_BULANAN");
    }
    if (!predikatBaik) {
      keterangan.push('Master predikat "Baik" belum tersedia');
      missingData.push("PREDIKAT_BAIK");
    }

    const base2 = {
      ...dasar,
      predikatSkp: predikatBaik?.nama ?? null,
      koefisienTahunan,
      pengali: predikatBaik?.pengali ?? null,
      nilaiPakAwal,
      batasAtas,
    };

    if (
      nilaiPakAwal == null ||
      koefisienTahunan == null ||
      batasAtas == null ||
      predikatBaik == null
    ) {
      return ok({
        ...base2,
        lengkap: false,
        keterangan,
        missingData,
        akSatuTahun: null,
        akSatuBulan: null,
        proyeksi: [],
        pakAkhirTahun: null,
          bulanKenaikanPangkat: null,
          eligibleAtStart: false,
          actualMonths: 0,
          forecastMonths: 0,
        periodeUsulanTerdekat: null,
      });
    }

    const actualAkByMonth = new Map(
      akRows.map((row) => [row.bulan, row.akFinal] as const)
    );
    const hybrid = projectPakAnchor({
      nilaiPakAwal,
      koefisienTahunan,
      pengaliBaik: predikatBaik.pengali,
      nilaiBatasBaru: batasAtas,
      actualAkByMonth,
    });
    const hasil = {
      proyeksi: hybrid.proyeksi.map(({ bulan, ak, nilaiPak, sumber }) => ({
        bulan,
        ak,
        nilaiPak,
        sumber,
      })),
      pakAkhirTahun: hybrid.proyeksi[11].nilaiPak,
      bulanKenaikanPangkat: hybrid.bulanKenaikanPangkat,
    };
    const periodeUsulanTerdekat2 =
      hybrid.eligibleAtStart || hasil.bulanKenaikanPangkat
      ? cariPeriodeUsulanTerdekat(
          hybrid.eligibleAtStart
            ? { tahun: tahun - 1, bulan: 12 }
            : { tahun, bulan: hasil.bulanKenaikanPangkat! },
          periodeItems
        )
      : null;
    return ok({
      ...base2,
      lengkap: true,
      keterangan: [],
      missingData: [],
      akSatuTahun: null,
      akSatuBulan: null,
      ...hasil,
      eligibleAtStart: hybrid.eligibleAtStart,
      actualMonths: actualAkByMonth.size,
      forecastMonths: 12 - actualAkByMonth.size,
      periodeUsulanTerdekat: periodeUsulanTerdekat2,
    });
  }
}
