import { PrismaClient } from "@/generated/prisma/client";
import { hitungProyeksiPak, ProyeksiBulanan } from "@/shared/utils/pak";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface ProyeksiPAKResult {
  pegawaiId: string;
  namaLengkap: string;
  tahun: number;
  /** true bila seluruh data jangkar tersedia dan proyeksi dapat dihitung. */
  lengkap: boolean;
  /** Daftar data jangkar yang belum lengkap (kosong bila `lengkap`). */
  keterangan: string[];
  jenjangNama: string | null;
  golonganKode: string | null;
  predikatSkp: string | null;
  koefisienTahunan: number | null;
  pengali: number | null;
  nilaiPakAwal: number | null;
  batasAtas: number | null;
  akSatuTahun: number | null;
  akSatuBulan: number | null;
  proyeksi: ProyeksiBulanan[];
  pakAkhirTahun: number | null;
  bulanKenaikanPangkat: number | null;
}

/**
 * Menghitung proyeksi PAK bulanan satu pegawai untuk satu tahun.
 *
 * Data jangkar diambil dari: penetapan PAK terakhir (`tanggal_pak` paling baru),
 * predikat SKP tahun bersangkutan, dan koefisien jenjang jabatan pegawai.
 * Bila ada yang kurang, mengembalikan `lengkap: false` dengan alasannya — bukan
 * melempar error — agar UI bisa menampilkan keadaan data.
 */
export class HitungProyeksiPAK {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(pegawaiId: string, tahun: number): Promise<Result<ProyeksiPAKResult, DomainError>> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: pegawaiId, deletedAt: null },
      include: { jenjangJabatan: true, golonganRef: true },
    });
    if (!pegawai) {
      return err(new NotFoundError(`Pegawai dengan id "${pegawaiId}" tidak ditemukan`));
    }

    const [penetapan, skp] = await Promise.all([
      this.prisma.penetapanPak.findFirst({
        where: { pegawaiId },
        orderBy: { tanggalPak: "desc" },
        include: { golongan: true },
      }),
      this.prisma.skpTahunan.findUnique({
        where: { pegawaiId_tahun: { pegawaiId, tahun } },
        include: { predikatSkp: true },
      }),
    ]);

    const koefisienTahunan = pegawai.jenjangJabatan?.koefisienTahunan ?? null;
    const pengali = skp?.predikatSkp.pengali ?? null;
    const nilaiPakAwal = penetapan
      ? penetapan.nilaiPakLama + penetapan.nilaiAkIntegrasi
      : null;
    // batas atas diambil dari golongan penetapan PAK, jatuh ke golongan pegawai.
    const golongan = penetapan?.golongan ?? pegawai.golonganRef;
    const batasAtas = golongan?.batasAtas ?? null;

    const keterangan: string[] = [];
    if (koefisienTahunan == null)
      keterangan.push("Jenjang jabatan pegawai belum diisi");
    if (penetapan == null) keterangan.push("Penetapan PAK belum ada");
    if (skp == null) keterangan.push(`Predikat SKP tahun ${tahun} belum ada`);

    const dasar = {
      pegawaiId,
      namaLengkap: pegawai.namaLengkap,
      tahun,
      jenjangNama: pegawai.jenjangJabatan?.nama ?? null,
      golonganKode: golongan?.kode ?? null,
      predikatSkp: skp?.predikatSkp.nama ?? null,
      koefisienTahunan,
      pengali,
      nilaiPakAwal,
      batasAtas,
    };

    if (koefisienTahunan == null || pengali == null || nilaiPakAwal == null) {
      return ok({
        ...dasar,
        lengkap: false,
        keterangan,
        akSatuTahun: null,
        akSatuBulan: null,
        proyeksi: [],
        pakAkhirTahun: null,
        bulanKenaikanPangkat: null,
      });
    }

    const hasil = hitungProyeksiPak({
      nilaiPakAwal,
      koefisienTahunan,
      pengali,
      batasAtas,
    });

    return ok({ ...dasar, lengkap: true, keterangan: [], ...hasil });
  }
}
