import type { PrismaClient, JenisSkenario } from "@/generated/prisma/client";
import {
  hitungProyeksiMultiTahun,
  buildAkPerBulan,
  cariPeriodeUsulanTerdekat,
  type ProyeksiMultiBulan,
  type PeriodeUsulanInfo,
} from "@/shared/utils/pak";
import { NotFoundError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { err, ok, type Result } from "@/shared-kernel/result";
import { resolvePakAnchor } from "@/core/use-cases/pak/resolve-pak-anchor";

export interface SkenarioDetailItem {
  tahun: number;
  bulan: number;
  predikatSkpId?: string | null;
  akManual?: number | null;
}

export interface HitungSkenarioInput {
  pegawaiId: string;
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number; // 1-12
  predikatAsumsiId?: string | null;
  /** Detail baris untuk CUSTOM_BULANAN / MANUAL_AK. */
  details?: SkenarioDetailItem[];
  /** Hentikan setelah ini banyak tahun bila batas belum tercapai. Default 12. */
  maxTahun?: number;
}

export interface SkenarioHasilProyeksi {
  namaLengkap: string;
  jenis: JenisSkenario;
  nilaiPakAwal: number | null;
  batasAtas: number | null;
  koefisienTahunan: number | null;
  predikatAsumsiNama: string | null;
  naik: { tahun: number; bulan: number } | null;
  /** Periode usulan KP terdekat setelah/pada bulan naik; null bila belum naik atau belum ada periode. */
  periodeUsulanTerdekat: PeriodeUsulanInfo | null;
  totalBulan: number;
  sisaAk: number | null;
  proyeksi: ProyeksiMultiBulan[];
  lengkap: boolean;
  keterangan: string[];
}

function emptyResult(
  namaLengkap: string,
  jenis: JenisSkenario,
  nilaiPakAwal: number | null,
  batasAtas: number | null,
  koefisienTahunan: number | null,
  predikatAsumsiNama: string | null,
  keterangan: string[]
): SkenarioHasilProyeksi {
  return {
    namaLengkap,
    jenis,
    nilaiPakAwal,
    batasAtas,
    koefisienTahunan,
    predikatAsumsiNama,
    naik: null,
    periodeUsulanTerdekat: null,
    totalBulan: 0,
    sisaAk: null,
    proyeksi: [],
    lengkap: false,
    keterangan,
  };
}

/**
 * Menghitung proyeksi skenario multi-tahun untuk satu pegawai.
 *
 * Sumber AK per bulan sesuai `jenis`:
 * - FIXED_PREDIKAT        — koef/12 × pengali(predikatAsumsi) setiap bulan
 * - CUSTOM_BULANAN        — detail → predikatSkp; fallback predikatAsumsi
 * - MANUAL_AK             — detail → akManual; fallback 0
 * - AKTUAL_PLUS_PROYEKSI  — AkBulanan aktual bila ada; else predikatAsumsi
 */
export class HitungSkenarioProyeksi {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(
    input: HitungSkenarioInput
  ): Promise<Result<SkenarioHasilProyeksi, DomainError>> {
    const pegawai = await this.prisma.pegawai.findFirst({
      where: { id: input.pegawaiId, deletedAt: null },
      include: { jenjangJabatan: true, golonganRef: true },
    });
    if (!pegawai) {
      return err(
        new NotFoundError(
          `Pegawai dengan id "${input.pegawaiId}" tidak ditemukan`
        )
      );
    }

    const penetapan = await this.prisma.penetapanPak.findFirst({
      where: {
        pegawaiId: input.pegawaiId,
        periodeAkhir: {
          lt: new Date(Date.UTC(input.tahunMulai, input.bulanMulai - 1, 1)),
        },
      },
      orderBy: { periodeAkhir: "desc" },
      include: { golongan: true },
    });

    const golongan = penetapan?.golongan ?? pegawai.golonganRef;

    const anchor = resolvePakAnchor(penetapan, {
      targetAk: golongan?.batasAtas,
      koefisienTahunan: pegawai.jenjangJabatan?.koefisienTahunan,
    });
    const koefisienTahunan = anchor?.koefisienTahunan ?? null;
    const nilaiPakAwal = anchor?.nilaiPakAwal ?? null;
    const batasAtas = anchor?.targetAk ?? null;

    const keterangan: string[] = [];
    if (koefisienTahunan == null)
      keterangan.push("Jenjang jabatan pegawai belum diisi");
    if (penetapan == null) keterangan.push("Penetapan PAK belum ada");
    if (batasAtas == null) keterangan.push("Target AK anchor belum tersedia");

    // Load predikat asumsi
    let pengaliAsumsi = 0;
    let predikatAsumsiNama: string | null = null;
    if (input.predikatAsumsiId) {
      const predikat = await this.prisma.predikatSkp.findUnique({
        where: { id: input.predikatAsumsiId },
      });
      if (!predikat) {
        keterangan.push("Predikat asumsi tidak ditemukan");
      } else {
        pengaliAsumsi = predikat.pengali;
        predikatAsumsiNama = predikat.nama;
      }
    } else if (input.jenis !== "MANUAL_AK") {
      keterangan.push("Predikat asumsi belum dipilih");
    }

    if (nilaiPakAwal == null) {
      return ok(
        emptyResult(
          pegawai.namaLengkap,
          input.jenis,
          nilaiPakAwal,
          batasAtas,
          koefisienTahunan,
          predikatAsumsiNama,
          keterangan
        )
      );
    }

    // Map detail rows by "tahun-bulan" for O(1) lookup
    const detailByKey = new Map<string, SkenarioDetailItem>();
    for (const d of input.details ?? []) {
      detailByKey.set(`${d.tahun}-${d.bulan}`, d);
    }

    // Batch-load pengali for unique predikat ids referenced by CUSTOM_BULANAN details
    const customPengaliMap = new Map<string, number>();
    if (input.jenis === "CUSTOM_BULANAN") {
      const ids = [
        ...new Set(
          (input.details ?? [])
            .map((d) => d.predikatSkpId)
            .filter((id): id is string => Boolean(id))
        ),
      ];
      if (ids.length > 0) {
        const rows = await this.prisma.predikatSkp.findMany({
          where: { id: { in: ids } },
          select: { id: true, pengali: true },
        });
        for (const r of rows) customPengaliMap.set(r.id, r.pengali);
      }
    }

    // Load actual AkBulanan for AKTUAL_PLUS_PROYEKSI
    const aktualMap = new Map<string, number>();
    if (input.jenis === "AKTUAL_PLUS_PROYEKSI") {
      const rows = await this.prisma.akBulanan.findMany({
        where: { pegawaiId: input.pegawaiId },
        select: { tahun: true, bulan: true, akFinal: true },
      });
      for (const r of rows) aktualMap.set(`${r.tahun}-${r.bulan}`, r.akFinal);
    }

    const hasil = hitungProyeksiMultiTahun({
      nilaiPakAwal,
      batasAtas,
      maxTahun: input.maxTahun ?? 12,
      tahunMulai: input.tahunMulai,
      bulanMulai: input.bulanMulai,
      akPerBulan: buildAkPerBulan({
        jenis: input.jenis,
        koefisienTahunan: koefisienTahunan ?? 0,
        pengaliAsumsi,
        detailByKey,
        pengaliById: customPengaliMap,
        aktualByKey: aktualMap,
      }),
    });

    // Load active periods and resolve nearest usulan period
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
    const periodeUsulanTerdekat = hasil.naik
      ? cariPeriodeUsulanTerdekat(hasil.naik, periodeItems)
      : null;

    return ok({
      namaLengkap: pegawai.namaLengkap,
      jenis: input.jenis,
      nilaiPakAwal,
      batasAtas,
      koefisienTahunan,
      predikatAsumsiNama,
      naik: hasil.naik,
      periodeUsulanTerdekat,
      totalBulan: hasil.totalBulan,
      sisaAk: hasil.sisaAk,
      proyeksi: hasil.proyeksi,
      lengkap: keterangan.length === 0,
      keterangan,
    });
  }
}
