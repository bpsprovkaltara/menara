import type { PrismaClient } from "@/generated/prisma/client";
import { hitungUsia } from "@/shared/utils/masa-kerja";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface KategoriJumlah {
  kode: string;
  jumlah: number;
}

export interface StatistikSDM {
  totalPegawai: number;
  totalSatker: number;
  perSatker: KategoriJumlah[];
  perJenisKelamin: KategoriJumlah[];
  perStatusKepegawaian: KategoriJumlah[];
  perJenisJabatan: KategoriJumlah[];
  perKelompokUsia: KategoriJumlah[];
}

const KELOMPOK_USIA = [
  { kelompok: "≤ 30 tahun", min: 0, max: 30 },
  { kelompok: "31–40 tahun", min: 31, max: 40 },
  { kelompok: "41–50 tahun", min: 41, max: 50 },
  { kelompok: "≥ 51 tahun", min: 51, max: 200 },
];

/**
 * Use-case dashboard: agregasi statistik SDM — menggantikan sheet `Rangkuman`.
 * Semua angka dihitung saat diminta, tidak ada nilai turunan yang disimpan.
 */
export class RingkasanStatistikSDM {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(): Promise<Result<StatistikSDM, DomainError>> {
    const where = { deletedAt: null };

    const [
      totalPegawai,
      satkerList,
      byUnit,
      byJk,
      byStatus,
      byJenis,
      lahirRows,
    ] = await Promise.all([
      this.prisma.pegawai.count({ where }),
      this.prisma.unitKerja.findMany({
        where: { deletedAt: null, kodeBps: { not: null } },
        select: { id: true, name: true, kodeBps: true },
        orderBy: { kodeBps: "asc" },
      }),
      this.prisma.pegawai.groupBy({
        by: ["unitKerjaId"],
        where,
        _count: { _all: true },
        orderBy: { unitKerjaId: "asc" },
      }),
      this.prisma.pegawai.groupBy({
        by: ["jenisKelamin"],
        where,
        _count: { _all: true },
        orderBy: { jenisKelamin: "asc" },
      }),
      this.prisma.pegawai.groupBy({
        by: ["statusKepegawaian"],
        where,
        _count: { _all: true },
        orderBy: { statusKepegawaian: "asc" },
      }),
      this.prisma.pegawai.groupBy({
        by: ["jenisJabatan"],
        where,
        _count: { _all: true },
        orderBy: { jenisJabatan: "asc" },
      }),
      this.prisma.pegawai.findMany({ where, select: { tanggalLahir: true } }),
    ]);

    const unitCount = new Map(byUnit.map((r) => [r.unitKerjaId, r._count._all]));
    const perSatker: KategoriJumlah[] = satkerList.map((s) => ({
      kode: s.name,
      jumlah: unitCount.get(s.id) ?? 0,
    }));

    const perJenisKelamin: KategoriJumlah[] = byJk.map((r) => ({
      kode: r.jenisKelamin ?? "Tidak diisi",
      jumlah: r._count._all,
    }));

    const perStatusKepegawaian: KategoriJumlah[] = byStatus.map((r) => ({
      kode: r.statusKepegawaian ?? "Tidak diisi",
      jumlah: r._count._all,
    }));

    const perJenisJabatan: KategoriJumlah[] = byJenis.map((r) => ({
      kode: r.jenisJabatan,
      jumlah: r._count._all,
    }));

    const now = new Date();
    const perKelompokUsia: KategoriJumlah[] = KELOMPOK_USIA.map((b) => ({
      kode: b.kelompok,
      jumlah: 0,
    }));
    for (const row of lahirRows) {
      const usia = hitungUsia(row.tanggalLahir, now);
      if (usia == null) continue;
      const idx = KELOMPOK_USIA.findIndex(
        (b) => usia >= b.min && usia <= b.max
      );
      if (idx >= 0) perKelompokUsia[idx].jumlah += 1;
    }

    return ok({
      totalPegawai,
      totalSatker: satkerList.length,
      perSatker,
      perJenisKelamin,
      perStatusKepegawaian,
      perJenisJabatan,
      perKelompokUsia,
    });
  }
}
