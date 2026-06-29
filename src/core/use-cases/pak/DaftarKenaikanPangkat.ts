import { PrismaClient } from "@/generated/prisma/client";
import { hitungProyeksiBulanan } from "@/shared/utils/pak";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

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
  bulanKenaikanPangkat: number;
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
    const pegawaiList = await this.prisma.pegawai.findMany({
      where: { deletedAt: null },
      include: {
        jenjangJabatan: true,
        golonganRef: true,
        penetapanPak: {
          orderBy: { tanggalPak: "desc" },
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
      const nilaiPakAwal = penetapan
        ? penetapan.nilaiPakLama + penetapan.nilaiAkIntegrasi
        : null;

      if (nilaiPakAwal == null || pegawai.akBulanan.length === 0) {
        totalDataTidakLengkap += 1;
        continue;
      }
      totalDiproyeksikan += 1;

      const akBulanan = Array(12).fill(0) as number[];
      for (const r of pegawai.akBulanan) akBulanan[r.bulan - 1] = r.akFinal;
      const totalAkTahun =
        Math.round(akBulanan.reduce((s, v) => s + v, 0) * 1e4) / 1e4;

      const golongan = penetapan?.golongan ?? pegawai.golonganRef;
      const batasAtas = golongan?.batasAtas ?? null;

      const hasil = hitungProyeksiBulanan({ nilaiPakAwal, akBulanan, batasAtas });

      if (hasil.bulanKenaikanPangkat !== null && batasAtas !== null) {
        baris.push({
          pegawaiId: pegawai.id,
          namaLengkap: pegawai.namaLengkap,
          nip: pegawai.nip,
          jenjangNama: pegawai.jenjangJabatan?.nama ?? null,
          golonganKode: golongan?.kode ?? null,
          nilaiPakAwal,
          totalAkTahun,
          batasAtas,
          pakAkhirTahun: hasil.pakAkhirTahun,
          bulanKenaikanPangkat: hasil.bulanKenaikanPangkat,
        });
      }
    }

    baris.sort(
      (a, b) =>
        a.bulanKenaikanPangkat - b.bulanKenaikanPangkat ||
        a.namaLengkap.localeCompare(b.namaLengkap)
    );

    return ok({ tahun, baris, totalDiproyeksikan, totalDataTidakLengkap });
  }
}
