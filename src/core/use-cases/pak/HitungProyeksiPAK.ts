import { PrismaClient } from "@/generated/prisma/client";
import {
  hitungProyeksiBulanan,
  hitungProyeksiPak,
  cariPeriodeUsulanTerdekat,
  type ProyeksiBulanan,
  type PeriodeUsulanInfo,
} from "@/shared/utils/pak";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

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
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    pegawaiId: string,
    tahun: number,
    asumsiPredikatId?: string
  ): Promise<Result<ProyeksiPAKResult, DomainError>> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      include: { jenjangJabatan: true, golonganRef: true },
    });
    if (!pegawai) {
      return err(
        new NotFoundError(`Pegawai dengan id "${pegawaiId}" tidak ditemukan`)
      );
    }

    const penetapan = await this.prisma.penetapanPak.findFirst({
      where: { pegawaiId },
      orderBy: { tanggalPak: "desc" },
      include: { golongan: true },
    });

    const koefisienTahunan = pegawai.jenjangJabatan?.koefisienTahunan ?? null;
    const nilaiPakAwal = penetapan
      ? penetapan.nilaiPakLama + penetapan.nilaiAkIntegrasi
      : null;
    // batas atas diambil dari golongan penetapan PAK, jatuh ke golongan pegawai.
    const golongan = penetapan?.golongan ?? pegawai.golonganRef;
    const batasAtas = golongan?.batasAtas ?? null;

    const mode: "ASUMSI" | "AKTUAL" = asumsiPredikatId ? "ASUMSI" : "AKTUAL";

    const dasar = {
      pegawaiId,
      namaLengkap: pegawai.namaLengkap,
      tahun,
      mode,
      jenjangNama: pegawai.jenjangJabatan?.nama ?? null,
      golonganKode: golongan?.kode ?? null,
    };

    // Load active KP periods once for recommendation
    const periodeRows = await this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
    });
    const periodeItems: PeriodeUsulanInfo[] = periodeRows.map((r) => ({
      id: r.id,
      nama: r.nama,
      tahun: r.tahun,
      bulan: r.tanggalEfektif.getMonth() + 1,
      tanggalEfektif: r.tanggalEfektif,
    }));

    // ── Mode 1: proyeksi cepat konstan ───────────────────────────────────────
    if (asumsiPredikatId) {
      const predikat = await this.prisma.predikatSkp.findUnique({
        where: { id: asumsiPredikatId },
      });
      const pengali = predikat?.pengali ?? null;

      const keterangan: string[] = [];
      if (koefisienTahunan == null)
        keterangan.push("Jenjang jabatan pegawai belum diisi");
      if (penetapan == null) keterangan.push("Penetapan PAK belum ada");
      if (predikat == null) keterangan.push("Predikat asumsi tidak ditemukan");

      const base1 = {
        ...dasar,
        predikatSkp: predikat?.nama ?? null,
        koefisienTahunan,
        pengali,
        nilaiPakAwal,
        batasAtas,
      };

      if (koefisienTahunan == null || pengali == null || nilaiPakAwal == null) {
        return ok({
          ...base1,
          lengkap: false,
          keterangan,
          akSatuTahun: null,
          akSatuBulan: null,
          proyeksi: [],
          pakAkhirTahun: null,
          bulanKenaikanPangkat: null,
          periodeUsulanTerdekat: null,
        });
      }

      const hasil = hitungProyeksiPak({
        nilaiPakAwal,
        koefisienTahunan,
        pengali,
        batasAtas,
      });
      const periodeUsulanTerdekat1 = hasil.bulanKenaikanPangkat
        ? cariPeriodeUsulanTerdekat({ tahun, bulan: hasil.bulanKenaikanPangkat }, periodeItems)
        : null;
      return ok({
        ...base1,
        lengkap: true,
        keterangan: [],
        ...hasil,
        periodeUsulanTerdekat: periodeUsulanTerdekat1,
      });
    }

    // ── Mode 2: capaian aktual per bulan ──────────────────────────────────────
    const akRows = await this.prisma.akBulanan.findMany({
      where: { pegawaiId, tahun },
      select: { bulan: true, akFinal: true },
    });
    const akBulanan = Array(12).fill(0) as number[];
    for (const r of akRows) akBulanan[r.bulan - 1] = r.akFinal;

    const keterangan: string[] = [];
    if (penetapan == null) keterangan.push("Penetapan PAK belum ada");
    if (akRows.length === 0)
      keterangan.push(`Capaian AK bulanan tahun ${tahun} belum ada`);

    const base2 = {
      ...dasar,
      predikatSkp: null,
      koefisienTahunan,
      pengali: null,
      nilaiPakAwal,
      batasAtas,
    };

    if (nilaiPakAwal == null || akRows.length === 0) {
      return ok({
        ...base2,
        lengkap: false,
        keterangan,
        akSatuTahun: null,
        akSatuBulan: null,
        proyeksi: [],
        pakAkhirTahun: null,
        bulanKenaikanPangkat: null,
        periodeUsulanTerdekat: null,
      });
    }

    const hasil = hitungProyeksiBulanan({ nilaiPakAwal, akBulanan, batasAtas });
    const periodeUsulanTerdekat2 = hasil.bulanKenaikanPangkat
      ? cariPeriodeUsulanTerdekat({ tahun, bulan: hasil.bulanKenaikanPangkat }, periodeItems)
      : null;
    return ok({
      ...base2,
      lengkap: true,
      keterangan: [],
      akSatuTahun: null,
      akSatuBulan: null,
      ...hasil,
      periodeUsulanTerdekat: periodeUsulanTerdekat2,
    });
  }
}
