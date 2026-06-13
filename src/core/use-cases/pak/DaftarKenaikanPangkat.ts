import { PrismaClient } from "@/generated/prisma/client";
import { hitungProyeksiPak } from "@/shared/utils/pak";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

/** Satu pegawai yang diproyeksikan naik pangkat pada tahun bersangkutan. */
export interface KenaikanPangkatBaris {
  pegawaiId: string;
  namaLengkap: string;
  nip: string;
  jenjangNama: string | null;
  golonganKode: string | null;
  predikatSkp: string | null;
  nilaiPakAwal: number;
  akSatuBulan: number;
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
 * tahun tertentu. Memuat seluruh data jangkar dalam satu kueri lalu memakai
 * mesin proyeksi murni yang sama dengan `HitungProyeksiPAK`.
 */
export class DaftarKenaikanPangkat {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(tahun: number): Promise<Result<DaftarKenaikanPangkatResult, DomainError>> {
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
        skpTahunan: {
          where: { tahun },
          include: { predikatSkp: true },
        },
      },
    });

    const baris: KenaikanPangkatBaris[] = [];
    let totalDiproyeksikan = 0;
    let totalDataTidakLengkap = 0;

    for (const pegawai of pegawaiList) {
      const koefisienTahunan = pegawai.jenjangJabatan?.koefisienTahunan ?? null;
      const penetapan = pegawai.penetapanPak[0] ?? null;
      const skp = pegawai.skpTahunan[0] ?? null;
      const pengali = skp?.predikatSkp.pengali ?? null;
      const nilaiPakAwal = penetapan
        ? penetapan.nilaiPakLama + penetapan.nilaiAkIntegrasi
        : null;

      if (
        koefisienTahunan == null ||
        pengali == null ||
        nilaiPakAwal == null
      ) {
        totalDataTidakLengkap += 1;
        continue;
      }
      totalDiproyeksikan += 1;

      const golongan = penetapan?.golongan ?? pegawai.golonganRef;
      const batasAtas = golongan?.batasAtas ?? null;

      const hasil = hitungProyeksiPak({
        nilaiPakAwal,
        koefisienTahunan,
        pengali,
        batasAtas,
      });

      if (hasil.bulanKenaikanPangkat !== null && batasAtas !== null) {
        baris.push({
          pegawaiId: pegawai.id,
          namaLengkap: pegawai.namaLengkap,
          nip: pegawai.nip,
          jenjangNama: pegawai.jenjangJabatan?.nama ?? null,
          golonganKode: golongan?.kode ?? null,
          predikatSkp: skp?.predikatSkp.nama ?? null,
          nilaiPakAwal,
          akSatuBulan: hasil.akSatuBulan,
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
