import { PrismaClient } from "@/generated/prisma/client";
import {
  classifyWorkforceSnapshot,
  formatAbkSnapshotDate,
  referenceDateForYear,
  selectAbkYear,
  type AbkWorkforceBucket,
} from "./workforce-snapshot";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RekapSelisihFilter {
  tahun?: number;
  satkerId?: string;
  /** Scope KEPALA (subtree) — dipakai di samping `satkerId`, bukan pengganti. */
  satkerIds?: string[];
}

/** Satu baris rekap: satu satker pada satu tahun. */
export interface RekapSelisihBaris {
  satkerId: string;
  satkerNama: string;
  satkerKode: string | null;
  tahun: number;
  kebutuhan: number;
  existing: number;
  existingAktual: number;
  /** kebutuhan − existingAktual; positif = kekurangan, negatif = kelebihan. */
  selisihAktual: number;
  /** kebutuhan − existing manual. */
  selisihManual: number;
  /** Alias kompatibilitas untuk selisihAktual. */
  selisih: number;
  /** Jumlah jabatan (formasi) yang punya angka kebutuhan pada tahun itu. */
  jumlahJabatan: number;
  pegawaiAktif: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  belumTerpetakan: number;
  konflik: number;
  tugasBelajar: number;
  statusTidakLengkap: number;
  selisihRiil: number;
}

export interface RekapSelisihTotal {
  kebutuhan: number;
  existing: number;
  existingAktual: number;
  selisihAktual: number;
  selisihManual: number;
  selisih: number;
  pegawaiAktif: number;
  pegawaiTersedia: number;
  terpetakanFormasi: number;
  belumTerpetakan: number;
  konflik: number;
  tugasBelajar: number;
  statusTidakLengkap: number;
  selisihRiil: number;
  kekuranganBruto: number;
  kelebihanBruto: number;
}

export interface RekapSelisihResult {
  baris: RekapSelisihBaris[];
  tren: Array<{
    tahun: number;
    kebutuhan: number;
    pegawaiTersedia: number;
    existingAktual: number;
  }>;
  tahunTersedia: number[];
  tahunDipilih: number | null;
  tanggalAcuan: string;
  total: RekapSelisihTotal;
}

/**
 * Agregasi gap ABK (Kebutuhan vs Existing Aktual) per satker × tahun.
 *
 * Sumber data adalah baris `kebutuhan_pegawai` (format panjang — satu baris per
 * jabatan per tahun). `existing` tetap angka manual dari spreadsheet, sedangkan
 * `existingAktual` dihitung dari penugasan pegawai aktif pada tahun terkait.
 */
export class RekapSelisih {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clock: () => Date = () => new Date(),
    private readonly knownConflictNips: ReadonlySet<string> = new Set()
  ) {}

  async execute(filter: RekapSelisihFilter = {}): Promise<Result<RekapSelisihResult, DomainError>> {
    const [rows, pegawai, formasi, penugasan] = await Promise.all([
      this.prisma.kebutuhanPegawai.findMany({
      where: {
        formasiJabatan: {
          deletedAt: null,
          ...(filter.satkerId ? { satkerId: filter.satkerId } : {}),
          ...(filter.satkerIds ? { satkerId: { in: filter.satkerIds } } : {}),
        },
      },
      select: {
        tahun: true,
        kebutuhan: true,
        existing: true,
        formasiJabatan: {
          select: {
            id: true,
            satker: { select: { id: true, name: true, kodeBps: true } },
            penugasan: {
              select: {
                formasiJabatanId: true,
                tglMulai: true,
                tglSelesai: true,
                pegawai: { select: { status: true, deletedAt: true } },
              },
            },
          },
        },
      },
      }),
      this.prisma.pegawai.findMany({
        where: {
          status: "AKTIF",
          deletedAt: null,
          ...(filter.satkerId ? { unitKerjaId: filter.satkerId } : {}),
          ...(filter.satkerIds ? { unitKerjaId: { in: filter.satkerIds } } : {}),
        },
        select: {
          id: true,
          nip: true,
          unitKerjaId: true,
          status: true,
          statusKepegawaian: true,
          deletedAt: true,
        },
      }),
      this.prisma.formasiJabatan.findMany({
        where: {
          deletedAt: null,
          ...(filter.satkerId ? { satkerId: filter.satkerId } : {}),
          ...(filter.satkerIds ? { satkerId: { in: filter.satkerIds } } : {}),
        },
        select: { id: true, satkerId: true },
      }),
      this.prisma.penugasanJabatan.findMany({
        select: {
          id: true,
          pegawaiId: true,
          formasiJabatanId: true,
          tglMulai: true,
          tglSelesai: true,
        },
      }),
    ]);

    const tahunTersediaList = [...new Set(rows.map((row) => row.tahun))].sort(
      (a, b) => a - b
    );
    const tahunDipilih = selectAbkYear(
      tahunTersediaList,
      filter.tahun,
      Number(formatAbkSnapshotDate(this.clock()).slice(0, 4))
    );
    const tanggalAcuan =
      tahunDipilih === null
        ? this.clock()
        : referenceDateForYear(tahunDipilih, this.clock());

    // Setiap tahun tersedia punya snapshot titik-waktu sendiri (31 Des tahun
    // itu, atau "hari ini" untuk tahun berjalan) — bukan satu snapshot yang
    // dipakai bersama untuk semua baris tahun, supaya tren per tahun berbeda.
    const conflictEmployeeIds = new Set(
      pegawai
        .filter((employee) => this.knownConflictNips.has(employee.nip))
        .map((employee) => employee.id)
    );
    const classificationByYear = new Map(
      tahunTersediaList.map((tahun) => [
        tahun,
        classifyWorkforceSnapshot({
          tanggalAcuan: referenceDateForYear(tahun, this.clock()),
          formasi,
          pegawai,
          penugasan,
          conflictEmployeeIds,
        }),
      ])
    );
    // Precompute per-tahun: satkerId+bucket → count, formasiId → count
    // (terpetakan saja), dan satkerId → total lintas bucket. Sekali pas,
    // dipakai ulang O(1) per baris di loop di bawah — bukan scan ulang
    // seluruh klasifikasi pegawai per baris.
    interface YearAggregates {
      bySatkerBucket: Map<string, number>; // key: `${satkerId}::${bucket}`
      bySatkerTotal: Map<string, number>; // key: satkerId (semua bucket)
      byFormasi: Map<string, number>; // key: formasiId, terpetakan saja
    }
    const aggregatesByYear = new Map<number, YearAggregates>();
    for (const [tahun, classification] of classificationByYear) {
      const bySatkerBucket = new Map<string, number>();
      const bySatkerTotal = new Map<string, number>();
      const byFormasi = new Map<string, number>();
      for (const row of Object.values(classification.byEmployeeId)) {
        const bucketKey = `${row.satkerId}::${row.bucket}`;
        bySatkerBucket.set(bucketKey, (bySatkerBucket.get(bucketKey) ?? 0) + 1);
        bySatkerTotal.set(row.satkerId, (bySatkerTotal.get(row.satkerId) ?? 0) + 1);
        if (row.bucket === "terpetakan" && row.formasiJabatanId) {
          byFormasi.set(
            row.formasiJabatanId,
            (byFormasi.get(row.formasiJabatanId) ?? 0) + 1
          );
        }
      }
      aggregatesByYear.set(tahun, { bySatkerBucket, bySatkerTotal, byFormasi });
    }

    const countSatker = (
      tahun: number,
      satkerId: string,
      bucket?: AbkWorkforceBucket
    ) => {
      const aggregates = aggregatesByYear.get(tahun);
      if (!aggregates) return 0;
      if (bucket) return aggregates.bySatkerBucket.get(`${satkerId}::${bucket}`) ?? 0;
      return aggregates.bySatkerTotal.get(satkerId) ?? 0;
    };
    const countFormasi = (tahun: number, formasiId: string) =>
      aggregatesByYear.get(tahun)?.byFormasi.get(formasiId) ?? 0;

    const peta = new Map<string, RekapSelisihBaris>();

    for (const row of rows) {
      const satker = row.formasiJabatan.satker;
      const kunci = `${satker.id}::${row.tahun}`;

      const baris =
        peta.get(kunci) ??
        ({
          satkerId: satker.id,
          satkerNama: satker.name,
          satkerKode: satker.kodeBps,
          tahun: row.tahun,
          kebutuhan: 0,
          existing: 0,
          existingAktual: 0,
          selisihAktual: 0,
          selisihManual: 0,
          selisih: 0,
          jumlahJabatan: 0,
          pegawaiAktif: countSatker(row.tahun, satker.id),
          pegawaiTersedia:
            countSatker(row.tahun, satker.id, "terpetakan") +
            countSatker(row.tahun, satker.id, "belumTerpetakan") +
            countSatker(row.tahun, satker.id, "konflik"),
          terpetakanFormasi: countSatker(row.tahun, satker.id, "terpetakan"),
          belumTerpetakan: countSatker(row.tahun, satker.id, "belumTerpetakan"),
          konflik: countSatker(row.tahun, satker.id, "konflik"),
          tugasBelajar: countSatker(row.tahun, satker.id, "tugasBelajar"),
          statusTidakLengkap: countSatker(
            row.tahun,
            satker.id,
            "statusTidakLengkap"
          ),
          selisihRiil: 0,
        } satisfies RekapSelisihBaris);

      const existingAktual = countFormasi(row.tahun, row.formasiJabatan.id);

      baris.kebutuhan += row.kebutuhan;
      baris.existing += row.existing;
      baris.existingAktual += existingAktual;
      baris.selisihAktual = baris.kebutuhan - baris.existingAktual;
      baris.selisihManual = baris.kebutuhan - baris.existing;
      baris.selisih = baris.selisihAktual;
      baris.selisihRiil = baris.kebutuhan - baris.pegawaiTersedia;
      baris.jumlahJabatan += 1;
      peta.set(kunci, baris);
    }

    const semuaBaris = [...peta.values()].sort(
      (a, b) =>
        a.tahun - b.tahun ||
        (a.satkerKode ?? "").localeCompare(b.satkerKode ?? "")
    );

    const baris = semuaBaris.filter((row) => row.tahun === tahunDipilih);
    const tren = tahunTersediaList.map((tahun) => {
      const rows = semuaBaris.filter((row) => row.tahun === tahun);
      return {
        tahun,
        kebutuhan: rows.reduce((sum, row) => sum + row.kebutuhan, 0),
        pegawaiTersedia: rows.reduce(
          (sum, row) => sum + row.pegawaiTersedia,
          0
        ),
        existingAktual: rows.reduce((sum, row) => sum + row.existingAktual, 0),
      };
    });
    const totalRows = semuaBaris.filter((row) => row.tahun === tahunDipilih);
    const total = totalRows.reduce<RekapSelisihTotal>(
      (acc, b) => ({
        kebutuhan: acc.kebutuhan + b.kebutuhan,
        existing: acc.existing + b.existing,
        existingAktual: acc.existingAktual + b.existingAktual,
        selisihAktual: acc.selisihAktual + b.selisihAktual,
        selisihManual: acc.selisihManual + b.selisihManual,
        selisih: acc.selisih + b.selisihAktual,
        pegawaiAktif: acc.pegawaiAktif + b.pegawaiAktif,
        pegawaiTersedia: acc.pegawaiTersedia + b.pegawaiTersedia,
        terpetakanFormasi: acc.terpetakanFormasi + b.terpetakanFormasi,
        belumTerpetakan: acc.belumTerpetakan + b.belumTerpetakan,
        konflik: acc.konflik + b.konflik,
        tugasBelajar: acc.tugasBelajar + b.tugasBelajar,
        statusTidakLengkap: acc.statusTidakLengkap + b.statusTidakLengkap,
        selisihRiil: acc.selisihRiil + b.selisihRiil,
        kekuranganBruto: acc.kekuranganBruto + Math.max(b.selisihRiil, 0),
        kelebihanBruto: acc.kelebihanBruto + Math.max(-b.selisihRiil, 0),
      }),
      {
        kebutuhan: 0,
        existing: 0,
        existingAktual: 0,
        selisihAktual: 0,
        selisihManual: 0,
        selisih: 0,
        pegawaiAktif: 0,
        pegawaiTersedia: 0,
        terpetakanFormasi: 0,
        belumTerpetakan: 0,
        konflik: 0,
        tugasBelajar: 0,
        statusTidakLengkap: 0,
        selisihRiil: 0,
        kekuranganBruto: 0,
        kelebihanBruto: 0,
      }
    );

    return ok({
      baris,
      tren,
      tahunTersedia: tahunTersediaList,
      tahunDipilih,
      tanggalAcuan: formatAbkSnapshotDate(tanggalAcuan),
      total,
    });
  }
}
