import type {
  IDashboardQuery,
  PeriodeKpMendatangRow,
} from "@/core/repositories/IDashboardQuery";
import { RingkasanKenaikanPangkat } from "@/core/use-cases/pak/RingkasanKenaikanPangkat";
import { hitungTanggalPensiun } from "@/shared/utils/masa-kerja";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface PensiunMendatang {
  nama: string;
  satker: string;
  /** Ulang tahun ke-BUP, bukan TMT SK pensiun. */
  tanggal: Date;
}

export interface AgendaKepegawaianResult {
  /** Layak naik pangkat ≤ 3 bulan lagi (bucket LAYAK_3, lihat pak.ts). */
  kenaikanPangkat: { count: number };
  /** Mencapai BUP dalam ≤ 6 bulan ke depan. */
  pensiun: { count: number; daftar: PensiunMendatang[] };
  /** Periode kenaikan pangkat aktif yang efektif dalam ≤ 6 bulan ke depan. */
  periodeKp: PeriodeKpMendatangRow[];
  /** Usulan berstatus SIAP_VERIFIKASI. */
  usulanMenunggu: number;
}

/**
 * Use-case dashboard: agenda kepegawaian jangka pendek — kenaikan pangkat
 * yang sudah dekat & pegawai yang akan pensiun. Mengalir dari "kondisi
 * sekarang" (komposisi) ke "apa yang akan datang" di narasi dashboard.
 */
export class AgendaKepegawaian {
  constructor(
    private readonly query: IDashboardQuery,
    private readonly ringkasanKp: RingkasanKenaikanPangkat
  ) {}

  async execute(opts: { unitKerjaIds?: string[] } = {}): Promise<Result<AgendaKepegawaianResult, DomainError>> {
    const now = new Date();
    const batas6Bulan = new Date(now);
    batas6Bulan.setMonth(batas6Bulan.getMonth() + 6);
    const scopedUnitIds = opts.unitKerjaIds;

    // Reuse bucket LAYAK_3 dari RingkasanKenaikanPangkat (F5) alih-alih
    // menduplikasi query + klasifikasi AK.
    const ringkasanResult = await this.ringkasanKp.execute(
      now.getFullYear()
    );
    if (!ringkasanResult.ok) return ringkasanResult;
    const { layak3Bulan, layak3BulanIds } = ringkasanResult.value;

    const [kpNamaRows, pegawaiPensiun, periodeKp, usulanMenunggu] = await Promise.all([
      this.query.listNamaPegawaiByIds(layak3BulanIds, scopedUnitIds),
      this.query.listPegawaiAktifPensiun(scopedUnitIds),
      this.query.listPeriodeKpMendatang({ dari: now, sampai: batas6Bulan }, scopedUnitIds),
      this.query.countUsulanSiapVerifikasi(scopedUnitIds),
    ]);

    const pensiunTerdekat = pegawaiPensiun
      .map((p) => ({
        nama: p.namaLengkap,
        satker: p.unitKerja.name,
        tanggal: hitungTanggalPensiun(
          p.tanggalLahir!,
          p.jenisJabatan,
          p.jenjangJabatan?.nama
        ),
      }))
      .filter((p) => p.tanggal >= now && p.tanggal <= batas6Bulan)
      .sort((a, b) => a.tanggal.getTime() - b.tanggal.getTime());

    return ok({
      kenaikanPangkat: {
        count: scopedUnitIds ? kpNamaRows.length : layak3Bulan,
      },
      pensiun: { count: pensiunTerdekat.length, daftar: pensiunTerdekat },
      periodeKp,
      usulanMenunggu,
    });
  }
}
