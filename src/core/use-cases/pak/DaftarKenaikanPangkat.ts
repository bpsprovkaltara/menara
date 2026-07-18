import { PrismaClient } from "@/generated/prisma/client";
import { cariPeriodeUsulanTerdekat, type PeriodeUsulanInfo } from "@/shared/utils/pak";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import { projectPakAnchor } from "@/core/use-cases/pak-import/project-pak-anchor";
import {
  resolvePakAnchor,
  startOfProjectionYear,
} from "@/core/use-cases/pak/resolve-pak-anchor";

/** Satu pegawai yang diproyeksikan naik pangkat pada tahun bersangkutan. */
export interface KenaikanPangkatBaris {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jenjangNama: string | null;
  golonganKode: string | null;
  nilaiPakAwal: number;
  /** Total AK yang dicapai sepanjang tahun (dari capaian bulanan). */
  totalAkTahun: number;
  batasAtas: number;
  pakAkhirTahun: number;
  /** Bulan (1–12) tercapainya `batasAtas`. */
  bulanKenaikanPangkat: number | null;
  statusAk: "SUDAH_MEMENUHI" | "DIPROYEKSIKAN";
  /** Periode usulan KP terdekat setelah bulan naik; null bila belum ada periode terkonfigurasi. */
  periodeUsulanTerdekat: PeriodeUsulanInfo | null;
}

export interface DaftarKenaikanPangkatResult {
  tahun: number;
  /** Pegawai yang diproyeksikan naik pangkat, urut bulan tercepat. */
  baris: KenaikanPangkatBaris[];
  /** Jumlah pegawai dengan data jangkar lengkap (dapat dihitung). */
  totalDiproyeksikan: number;
  /** Jumlah pegawai dengan data jangkar belum lengkap. */
  totalDataTidakLengkap: number;
}

/**
 * Menyaring pegawai yang diproyeksikan mencapai ambang kenaikan pangkat pada
 * tahun tertentu, dari **capaian AK bulanan aktual** (Mode 2). Memuat seluruh
 * data jangkar dalam satu kueri lalu memakai `hitungProyeksiBulanan`.
 */
export class DaftarKenaikanPangkat {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    tahun: number
  ): Promise<Result<DaftarKenaikanPangkatResult, DomainError>> {
    // Load active KP periods once for all rows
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
    const predikatBaik = await this.prisma.predikatSkp.findUnique({
      where: { nama: "Baik" },
      select: { pengali: true },
    });

    const pegawaiList = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      include: {
        jenjangJabatan: true,
        golonganRef: true,
        penetapanPak: {
          where: { periodeAkhir: { lt: startOfProjectionYear(tahun) } },
          orderBy: { periodeAkhir: "desc" },
          take: 1,
          include: { golongan: true },
        },
        akBulanan: {
          where: { tahun },
          select: { bulan: true, akFinal: true },
        },
      },
    });

    const baris: KenaikanPangkatBaris[] = [];
    let totalDiproyeksikan = 0;
    let totalDataTidakLengkap = 0;

    for (const pegawai of pegawaiList) {
      const penetapan = pegawai.penetapanPak[0] ?? null;
      const golongan = penetapan?.golongan ?? pegawai.golonganRef;
      const anchor = resolvePakAnchor(penetapan, {
        targetAk: golongan?.batasAtas,
        koefisienTahunan: pegawai.jenjangJabatan?.koefisienTahunan,
        golonganKode: golongan?.kode,
        jenjangNama: pegawai.jenjangJabatan?.nama,
      });

      if (
        !anchor ||
        anchor.targetAk == null ||
        anchor.koefisienTahunan == null ||
        predikatBaik == null
      ) {
        totalDataTidakLengkap += 1;
        continue;
      }
      totalDiproyeksikan += 1;

      const hasil = projectPakAnchor({
        nilaiPakAwal: anchor.nilaiPakAwal,
        koefisienTahunan: anchor.koefisienTahunan,
        pengaliBaik: predikatBaik.pengali,
        nilaiBatasBaru: anchor.targetAk,
        actualAkByMonth: new Map(
          pegawai.akBulanan.map((row) => [row.bulan, row.akFinal] as const)
        ),
      });
      const totalAkTahun =
        Math.round(
          hasil.proyeksi.reduce((sum, row) => sum + row.ak, 0) * 1e4
        ) / 1e4;

      if (hasil.eligibleAtStart || hasil.bulanKenaikanPangkat !== null) {
        const periodeUsulanTerdekat = cariPeriodeUsulanTerdekat(
          hasil.eligibleAtStart
            ? { tahun: tahun - 1, bulan: 12 }
            : { tahun, bulan: hasil.bulanKenaikanPangkat! },
          periodeItems
        );
        baris.push({
          pegawaiId: pegawai.id,
          namaLengkap: pegawai.namaLengkap,
          nip: pegawai.nip,
          jenjangNama: anchor.jenjangNama,
          golonganKode: anchor.golonganKode,
          nilaiPakAwal: anchor.nilaiPakAwal,
          totalAkTahun,
          batasAtas: anchor.targetAk,
          pakAkhirTahun: hasil.proyeksi[11].nilaiPak,
          bulanKenaikanPangkat: hasil.bulanKenaikanPangkat,
          statusAk: hasil.eligibleAtStart
            ? "SUDAH_MEMENUHI"
            : "DIPROYEKSIKAN",
          periodeUsulanTerdekat,
        });
      }
    }

    baris.sort(
      (a, b) =>
        (a.bulanKenaikanPangkat ?? 0) - (b.bulanKenaikanPangkat ?? 0) ||
        a.namaLengkap.localeCompare(b.namaLengkap)
    );

    return ok({ tahun, baris, totalDiproyeksikan, totalDataTidakLengkap });
  }
}
