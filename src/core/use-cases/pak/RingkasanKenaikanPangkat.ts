/**
 * Modul: Use case: RingkasanKenaikanPangkat
 * Tanggung jawab: Agregasi satu-pass semua JF pegawai untuk kartu DSS dashboard.
 *
 * Asumsi proyeksi (dinyatakan eksplisit — dipakai oleh UI):
 *   avgAkPerBulan = rata-rata AkBulanan.akFinal yang telah diinput untuk tahun
 *   bersangkutan. Bila belum ada data AkBulanan, fallback ke:
 *   jenjangJabatan.koefisienTahunan / 12  (setara predikat "Baik", pengali 1.0).
 */

import {
  JenisJabatan,
  StatusDokumen,
  StatusUjiKompetensi,
  StatusUsulan,
  type PrismaClient,
} from "@/generated/prisma/client";
import { klasifikasiAkState } from "@/shared/utils/pak";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";
import {
  resolvePakAnchor,
  startOfProjectionYear,
} from "@/core/use-cases/pak/resolve-pak-anchor";

export interface RingkasanKenaikanPangkatResult {
  tahun: number;
  /** Semua pegawai dengan jenisJabatan FUNGSIONAL. */
  totalJf: number;
  /** AK kumulatif s/d sekarang sudah ≥ batasAtas. */
  memenuhiAk: number;
  /** Belum memenuhi tapi diproyeksikan capai batasAtas dalam ≤ 3 bulan. */
  layak3Bulan: number;
  /** Belum memenuhi tapi diproyeksikan capai batasAtas dalam 4–6 bulan. */
  layak6Bulan: number;
  /** memenuhiAk DAN belum ada usulan dengan statusDokumen LENGKAP. */
  perluDokumen: number;
  /** Ada usulan dengan statusUjiKompetensi PERLU. */
  perluUjiKompetensi: number;
  /** Ada usulan dengan statusUsulan SIAP_USUL. */
  siapUsul: number;
  /** Ada usulan dengan statusUsulan DIUSULKAN. */
  sudahDiusulkan: number;
  /** Tidak ada PenetapanPak atau golongan (data jangkar belum lengkap). */
  dataTidakLengkap: number;
  // ID lists untuk deep-link dari UI
  memenuhiAkIds: string[];
  layak3BulanIds: string[];
  layak6BulanIds: string[];
  perluDokumenIds: string[];
  siapUsulIds: string[];
  sudahDiusulkanIds: string[];
}

export class RingkasanKenaikanPangkat {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    tahun: number
  ): Promise<Result<RingkasanKenaikanPangkatResult, DomainError>> {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1; // 1–12
    // Batas bulan untuk menghitung AK "s/d sekarang":
    //   tahun lalu  → semua 12 bulan; tahun ini → s/d bulan ini; masa depan → 0
    const cutoffBulan =
      tahun < currentYear ? 12 : tahun === currentYear ? currentMonth : 0;
    const predikatBaik = await this.prisma.predikatSkp.findUnique({
      where: { nama: "Baik" },
      select: { pengali: true },
    });

    const pegawaiList = await this.prisma.pegawai.findMany({
      where: { deletedAt: null, jenisJabatan: JenisJabatan.FUNGSIONAL },
      include: {
        jenjangJabatan: { select: { koefisienTahunan: true } },
        golonganRef: { select: { batasAtas: true } },
        penetapanPak: {
          where: { periodeAkhir: { lt: startOfProjectionYear(tahun) } },
          orderBy: { periodeAkhir: "desc" },
          take: 1,
          include: { golongan: { select: { batasAtas: true } } },
        },
        akBulanan: {
          where: { tahun },
          select: { bulan: true, akFinal: true },
        },
        usulanKenaikanPangkat: {
          select: {
            statusDokumen: true,
            statusUjiKompetensi: true,
            statusUsulan: true,
          },
        },
      },
    });

    const result: RingkasanKenaikanPangkatResult = {
      tahun,
      totalJf: 0,
      memenuhiAk: 0,
      layak3Bulan: 0,
      layak6Bulan: 0,
      perluDokumen: 0,
      perluUjiKompetensi: 0,
      siapUsul: 0,
      sudahDiusulkan: 0,
      dataTidakLengkap: 0,
      memenuhiAkIds: [],
      layak3BulanIds: [],
      layak6BulanIds: [],
      perluDokumenIds: [],
      siapUsulIds: [],
      sudahDiusulkanIds: [],
    };

    for (const pegawai of pegawaiList) {
      result.totalJf++;

      const penetapan = pegawai.penetapanPak[0] ?? null;
      const anchor = resolvePakAnchor(penetapan, {
        targetAk:
          penetapan?.golongan?.batasAtas ??
          pegawai.golonganRef?.batasAtas ??
          null,
        koefisienTahunan:
          pegawai.jenjangJabatan?.koefisienTahunan ?? null,
      });
      const nilaiPakAwal = anchor?.nilaiPakAwal ?? null;
      const batasAtas = anchor?.targetAk ?? null;

      if (nilaiPakAwal == null || batasAtas == null) {
        result.dataTidakLengkap++;
        continue;
      }

      // AK kumulatif s/d cutoff bulan
      const akUntilNow = pegawai.akBulanan
        .filter((b) => b.bulan <= cutoffBulan)
        .reduce((s, b) => s + b.akFinal, 0);
      const currentAk = nilaiPakAwal + akUntilNow;

      // Rata-rata AK per bulan (dari semua entri yang sudah diinput tahun ini)
      // ponytail: fallback ke koefisienTahunan/12 (= predikat Baik, pengali 1.0)
      const akEntries = pegawai.akBulanan;
      const avgAkPerBulan =
        akEntries.length > 0
          ? akEntries.reduce((s, b) => s + b.akFinal, 0) / akEntries.length
          : ((anchor?.koefisienTahunan ?? 0) / 12) *
            (predikatBaik?.pengali ?? 1);

      const bucket = klasifikasiAkState({ currentAk, batasAtas, avgAkPerBulan });

      if (bucket === "MEMENUHI") {
        result.memenuhiAk++;
        result.memenuhiAkIds.push(pegawai.id);
        const hasLengkap = pegawai.usulanKenaikanPangkat.some(
          (u) => u.statusDokumen === StatusDokumen.LENGKAP
        );
        if (!hasLengkap) {
          result.perluDokumen++;
          result.perluDokumenIds.push(pegawai.id);
        }
      } else if (bucket === "LAYAK_3") {
        result.layak3Bulan++;
        result.layak3BulanIds.push(pegawai.id);
      } else if (bucket === "LAYAK_6") {
        result.layak6Bulan++;
        result.layak6BulanIds.push(pegawai.id);
      }

      if (
        pegawai.usulanKenaikanPangkat.some(
          (u) => u.statusUjiKompetensi === StatusUjiKompetensi.PERLU
        )
      ) {
        result.perluUjiKompetensi++;
      }
      if (
        pegawai.usulanKenaikanPangkat.some(
          (u) => u.statusUsulan === StatusUsulan.SIAP_USUL
        )
      ) {
        result.siapUsul++;
        result.siapUsulIds.push(pegawai.id);
      }
      if (
        pegawai.usulanKenaikanPangkat.some(
          (u) => u.statusUsulan === StatusUsulan.DIUSULKAN
        )
      ) {
        result.sudahDiusulkan++;
        result.sudahDiusulkanIds.push(pegawai.id);
      }
    }

    return ok(result);
  }
}
