import type { PrismaClient, JenisSkenario, Prisma } from "@/generated/prisma/client";
import {
  hitungProyeksiMultiTahun,
  buildAkPerBulan,
  cariPeriodeUsulanTerdekat,
  toPeriodeUsulanInfo,
  type ProyeksiMultiBulan,
  type PeriodeUsulanInfo,
} from "@/shared/utils/pak";
import { NotFoundError, ValidationError } from "@/core/errors/domain-error";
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

/** Input `executeBatch` — hanya mendukung `FIXED_PREDIKAT` (satu-satunya jenis
 * yang dipakai `SaranPromosi`). Jenis lain butuh `details`/`AkBulanan` per
 * pegawai dan tidak bisa di-batch tanpa memuat ulang N konteks berbeda. */
export interface HitungSkenarioBatchInput {
  pegawaiIds: string[];
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  predikatAsumsiId?: string | null;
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

type PegawaiRowSkenario = Prisma.PegawaiGetPayload<{
  include: { jenjangJabatan: true; golonganRef: true };
}>;

type PenetapanRowSkenario = Prisma.PenetapanPakGetPayload<{
  include: { golongan: true };
}>;

/** Konteks yang sudah dimuat, dipakai `computeSkenario` (murni, tanpa I/O). */
interface ComputeSkenarioContext {
  pegawai: PegawaiRowSkenario;
  penetapan: PenetapanRowSkenario | null;
  pengaliAsumsi: number;
  predikatAsumsiNama: string | null;
  /** Keterangan terkait resolusi predikat asumsi, sudah dihitung pemanggil. */
  predikatKeterangan: string[];
  periodeItems: PeriodeUsulanInfo[];
  jenis: JenisSkenario;
  tahunMulai: number;
  bulanMulai: number;
  maxTahun?: number;
  details?: SkenarioDetailItem[];
  customPengaliMap: Map<string, number>;
  aktualMap: Map<string, number>;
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

  /**
   * Perhitungan per pegawai murni — tidak menyentuh Prisma. Dipakai bersama
   * oleh `execute` (satu pegawai, memuat konteksnya sendiri) dan
   * `executeBatch` (N pegawai, konteks dimuat sekali untuk semuanya).
   */
  private computeSkenario(ctx: ComputeSkenarioContext): SkenarioHasilProyeksi {
    const {
      pegawai,
      penetapan,
      pengaliAsumsi,
      predikatAsumsiNama,
      predikatKeterangan,
      periodeItems,
      jenis,
      tahunMulai,
      bulanMulai,
      maxTahun,
      details,
      customPengaliMap,
      aktualMap,
    } = ctx;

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
    keterangan.push(...predikatKeterangan);

    if (nilaiPakAwal == null) {
      return emptyResult(
        pegawai.namaLengkap,
        jenis,
        nilaiPakAwal,
        batasAtas,
        koefisienTahunan,
        predikatAsumsiNama,
        keterangan
      );
    }

    // Map detail rows by "tahun-bulan" for O(1) lookup
    const detailByKey = new Map<string, SkenarioDetailItem>();
    for (const d of details ?? []) {
      detailByKey.set(`${d.tahun}-${d.bulan}`, d);
    }

    const hasil = hitungProyeksiMultiTahun({
      nilaiPakAwal,
      batasAtas,
      maxTahun: maxTahun ?? 12,
      tahunMulai,
      bulanMulai,
      akPerBulan: buildAkPerBulan({
        jenis,
        koefisienTahunan: koefisienTahunan ?? 0,
        pengaliAsumsi,
        detailByKey,
        pengaliById: customPengaliMap,
        aktualByKey: aktualMap,
      }),
    });

    const periodeUsulanTerdekat = hasil.naik
      ? cariPeriodeUsulanTerdekat(hasil.naik, periodeItems)
      : null;

    return {
      namaLengkap: pegawai.namaLengkap,
      jenis,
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
    };
  }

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

    // Load predikat asumsi
    let pengaliAsumsi = 0;
    let predikatAsumsiNama: string | null = null;
    const predikatKeterangan: string[] = [];
    if (input.predikatAsumsiId) {
      const predikat = await this.prisma.predikatSkp.findUnique({
        where: { id: input.predikatAsumsiId },
      });
      if (!predikat) {
        predikatKeterangan.push("Predikat asumsi tidak ditemukan");
      } else {
        pengaliAsumsi = predikat.pengali;
        predikatAsumsiNama = predikat.nama;
      }
    } else if (input.jenis !== "MANUAL_AK") {
      predikatKeterangan.push("Predikat asumsi belum dipilih");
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

    // Load active periods and resolve nearest usulan period
    const periodeRows = await this.prisma.periodeKenaikanPangkat.findMany({
      where: { aktif: true },
      select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
    });
    const periodeItems = toPeriodeUsulanInfo(periodeRows);

    return ok(
      this.computeSkenario({
        pegawai,
        penetapan,
        pengaliAsumsi,
        predikatAsumsiNama,
        predikatKeterangan,
        periodeItems,
        jenis: input.jenis,
        tahunMulai: input.tahunMulai,
        bulanMulai: input.bulanMulai,
        maxTahun: input.maxTahun,
        details: input.details,
        customPengaliMap,
        aktualMap,
      })
    );
  }

  /**
   * Versi batch `execute` — memuat konteks SEKALI untuk seluruh `pegawaiIds`,
   * lalu menghitung proyeksi tiap pegawai di memori lewat `computeSkenario`.
   * Hanya mendukung `FIXED_PREDIKAT`; jenis lain butuh `details`/`AkBulanan`
   * per pegawai dan mengembalikan `ValidationError` alih-alih diam-diam
   * menghasilkan angka yang salah.
   *
   * Pegawai yang tidak ditemukan (mis. terhapus di antara query) tidak
   * menghasilkan error — cukup absen dari map hasil, setara dengan
   * `NotFoundError` per-pegawai yang di-skip pemanggil `execute`.
   */
  async executeBatch(
    input: HitungSkenarioBatchInput
  ): Promise<Result<Map<string, SkenarioHasilProyeksi>, DomainError>> {
    if (input.jenis !== "FIXED_PREDIKAT") {
      return err(
        new ValidationError(
          `executeBatch hanya mendukung jenis FIXED_PREDIKAT, diterima "${input.jenis}"`
        )
      );
    }
    if (input.pegawaiIds.length === 0) return ok(new Map());

    const cutoff = new Date(
      Date.UTC(input.tahunMulai, input.bulanMulai - 1, 1)
    );

    const [pegawaiRows, penetapanRows, predikat, periodeRows] =
      await Promise.all([
        this.prisma.pegawai.findMany({
          where: { id: { in: input.pegawaiIds }, deletedAt: null },
          include: { jenjangJabatan: true, golonganRef: true },
        }),
        this.prisma.penetapanPak.findMany({
          where: {
            pegawaiId: { in: input.pegawaiIds },
            periodeAkhir: { lt: cutoff },
          },
          orderBy: [{ pegawaiId: "asc" }, { periodeAkhir: "desc" }],
          include: { golongan: true },
        }),
        input.predikatAsumsiId
          ? this.prisma.predikatSkp.findUnique({
              where: { id: input.predikatAsumsiId },
            })
          : Promise.resolve(null),
        this.prisma.periodeKenaikanPangkat.findMany({
          where: { aktif: true },
          select: { id: true, nama: true, tahun: true, tanggalEfektif: true },
        }),
      ]);

    let pengaliAsumsi = 0;
    let predikatAsumsiNama: string | null = null;
    const predikatKeterangan: string[] = [];
    if (input.predikatAsumsiId) {
      if (!predikat) {
        predikatKeterangan.push("Predikat asumsi tidak ditemukan");
      } else {
        pengaliAsumsi = predikat.pengali;
        predikatAsumsiNama = predikat.nama;
      }
    } else {
      predikatKeterangan.push("Predikat asumsi belum dipilih");
    }

    const periodeItems = toPeriodeUsulanInfo(periodeRows);

    // Baris pertama per pegawai — setara `findFirst` orderBy periodeAkhir
    // desc, karena hasil sudah terurut pegawaiId asc, periodeAkhir desc.
    const penetapanByPegawai = new Map<string, PenetapanRowSkenario>();
    for (const row of penetapanRows) {
      if (!penetapanByPegawai.has(row.pegawaiId)) {
        penetapanByPegawai.set(row.pegawaiId, row);
      }
    }

    const hasil = new Map<string, SkenarioHasilProyeksi>();
    for (const pegawai of pegawaiRows) {
      hasil.set(
        pegawai.id,
        this.computeSkenario({
          pegawai,
          penetapan: penetapanByPegawai.get(pegawai.id) ?? null,
          pengaliAsumsi,
          predikatAsumsiNama,
          predikatKeterangan,
          periodeItems,
          jenis: input.jenis,
          tahunMulai: input.tahunMulai,
          bulanMulai: input.bulanMulai,
          maxTahun: input.maxTahun,
          details: undefined,
          customPengaliMap: new Map(),
          aktualMap: new Map(),
        })
      );
    }

    return ok(hasil);
  }
}
