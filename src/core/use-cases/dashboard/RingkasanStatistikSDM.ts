import type { PrismaClient } from "@/generated/prisma/client";
import { hitungUsia } from "@/shared/utils/masa-kerja";
import { pisahkanRumpunJenjang } from "@/shared/utils/jabatan";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface KategoriJumlah {
  kode: string;
  jumlah: number;
}

export interface SatkerInfo {
  id: string;
  name: string;
  kodeBps: string | null;
}

/** Cross-tab kelompok usia × jenis kelamin — dipakai population pyramid. */
export interface UsiaGenderJumlah {
  kelompok: string;
  lk: number;
  pr: number;
}

/** Rumpun (parsed dari prefix jabatan) → jenjang → jumlah — dipakai rincian. */
export interface RumpunJenjangJumlah {
  rumpun: string;
  jenjang: string;
  jumlah: number;
}

/** Golongan utama (I–IV) → sub-level (a–e) → jumlah — dipakai stacked bar. */
export interface GolonganSubJumlah {
  utama: string;
  sub: string;
  jumlah: number;
}

/** Agregat SDM untuk satu satker (atau total Kaltara). */
export interface SatkerAgregat {
  total: number;
  perJenisKelamin: KategoriJumlah[];
  /** Flat — di-nest utama → sub di client (lihat golongan-stacked-chart.tsx). */
  golonganDetail: GolonganSubJumlah[];
  perUsiaGender: UsiaGenderJumlah[];
  perJenisJabatan: KategoriJumlah[];
  perStatusKepegawaian: KategoriJumlah[];
  /** Flat — di-nest rumpun → jenjang di client (lihat fungsional-rincian.tsx). */
  rumpunJenjang: RumpunJenjangJumlah[];
}

export interface StatistikSDM {
  /** Satker = UnitKerja dengan kodeBps terisi (7 satker Kaltara). */
  satkerList: SatkerInfo[];
  totalAgregat: SatkerAgregat;
  /** Keyed by satkerId — dipakai client untuk ganti slice tanpa round-trip. */
  perSatker: Record<string, SatkerAgregat>;
}

const KELOMPOK_USIA = [
  { kelompok: "≤ 30 tahun", min: 0, max: 30 },
  { kelompok: "31–40 tahun", min: 31, max: 40 },
  { kelompok: "41–50 tahun", min: 41, max: 50 },
  { kelompok: "≥ 51 tahun", min: 51, max: 200 },
];

const KELOMPOK_GOLONGAN = ["I", "II", "III", "IV"];

/** Ambil kelompok golongan (I–IV) dari string mentah "III/a" → "III". */
export function kelompokGolongan(golongan: string): string {
  return golongan.split("/")[0]?.trim().toUpperCase() ?? golongan;
}

const SUB_GOLONGAN_VALID = ["a", "b", "c", "d", "e"];

/**
 * Ambil sub-level dari string mentah "III/a" → "a"; hilang/tak dikenal → "-".
 * Divalidasi terhadap allowlist (bukan sekadar lowercase) — `golongan` adalah
 * teks bebas hasil impor Excel yang lolos apa adanya jadi nama series chart
 * (lihat golongan-stacked-chart.tsx), jadi nilai tak dikenal harus dibuang di
 * sini alih-alih ikut mengalir ke tooltip HTML ECharts.
 */
function subGolongan(golongan: string): string {
  const sub = golongan.split("/")[1]?.trim().toLowerCase();
  return sub && SUB_GOLONGAN_VALID.includes(sub) ? sub : "-";
}

interface PegawaiRow {
  unitKerjaId: string;
  jenisKelamin: string | null;
  statusKepegawaian: string | null;
  jenisJabatan: string;
  golongan: string;
  tanggalLahir: Date | null;
  jabatan: string;
  jenjangJabatan: { nama: string } | null;
}

/** Akumulator mutable satu satker — dipakai lalu diringkas via `finalize`. */
interface Akumulator {
  total: number;
  jenisKelamin: Map<string, number>;
  golonganDetail: Map<string, Map<string, number>>; // utama -> sub -> jumlah
  usiaLk: number[]; // sejajar indeks dengan KELOMPOK_USIA
  usiaPr: number[]; // sejajar indeks dengan KELOMPOK_USIA
  jenisJabatan: Map<string, number>;
  statusKepegawaian: Map<string, number>;
  rumpunJenjang: Map<string, Map<string, number>>;
}

function akumulatorBaru(): Akumulator {
  return {
    total: 0,
    jenisKelamin: new Map(),
    golonganDetail: new Map(),
    usiaLk: KELOMPOK_USIA.map(() => 0),
    usiaPr: KELOMPOK_USIA.map(() => 0),
    jenisJabatan: new Map(),
    statusKepegawaian: new Map(),
    rumpunJenjang: new Map(),
  };
}

function tambahKePeta(peta: Map<string, number>, kode: string) {
  peta.set(kode, (peta.get(kode) ?? 0) + 1);
}

function tambah(acc: Akumulator, p: PegawaiRow, now: Date) {
  acc.total++;
  tambahKePeta(acc.jenisKelamin, p.jenisKelamin ?? "Tidak diisi");
  tambahKePeta(acc.jenisJabatan, p.jenisJabatan);
  tambahKePeta(acc.statusKepegawaian, p.statusKepegawaian ?? "Tidak diisi");

  const utama = kelompokGolongan(p.golongan);
  if (KELOMPOK_GOLONGAN.includes(utama)) {
    const sub = subGolongan(p.golongan);
    const perSub = acc.golonganDetail.get(utama) ?? new Map<string, number>();
    perSub.set(sub, (perSub.get(sub) ?? 0) + 1);
    acc.golonganDetail.set(utama, perSub);
  }

  const usia = hitungUsia(p.tanggalLahir, now);
  if (usia != null) {
    const idx = KELOMPOK_USIA.findIndex((b) => usia >= b.min && usia <= b.max);
    if (idx >= 0) {
      if (p.jenisKelamin === "LK") acc.usiaLk[idx] += 1;
      else if (p.jenisKelamin === "PR") acc.usiaPr[idx] += 1;
    }
  }

  if (p.jenisJabatan === "FUNGSIONAL") {
    const hasil = pisahkanRumpunJenjang(p.jabatan, p.jenjangJabatan?.nama ?? null);
    if (hasil) {
      const perJenjang = acc.rumpunJenjang.get(hasil.rumpun) ?? new Map<string, number>();
      perJenjang.set(hasil.jenjang, (perJenjang.get(hasil.jenjang) ?? 0) + 1);
      acc.rumpunJenjang.set(hasil.rumpun, perJenjang);
    }
  }
}

function finalize(acc: Akumulator): SatkerAgregat {
  return {
    total: acc.total,
    perJenisKelamin: [...acc.jenisKelamin].map(([kode, jumlah]) => ({ kode, jumlah })),
    golonganDetail: KELOMPOK_GOLONGAN.flatMap((utama) => {
      const perSub = acc.golonganDetail.get(utama);
      if (!perSub) return [];
      return [...perSub]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([sub, jumlah]) => ({ utama, sub, jumlah }));
    }),
    perUsiaGender: KELOMPOK_USIA.map((b, i) => ({
      kelompok: b.kelompok,
      lk: acc.usiaLk[i],
      pr: acc.usiaPr[i],
    })),
    perJenisJabatan: [...acc.jenisJabatan].map(([kode, jumlah]) => ({ kode, jumlah })),
    perStatusKepegawaian: [...acc.statusKepegawaian].map(([kode, jumlah]) => ({
      kode,
      jumlah,
    })),
    rumpunJenjang: [...acc.rumpunJenjang].flatMap(([rumpun, perJenjang]) =>
      [...perJenjang].map(([jenjang, jumlah]) => ({ rumpun, jenjang, jumlah }))
    ),
  };
}

/**
 * Use-case dashboard: agregasi statistik SDM — menggantikan sheet `Rangkuman`.
 * Satu pass query pegawai (field minimal) diagregasi in-memory per satker +
 * total Kaltara sekaligus, sehingga client bisa ganti slice satker tanpa
 * round-trip server (lihat dashboard-client.tsx).
 */
export class RingkasanStatistikSDM {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(opts: { unitKerjaIds?: string[] } = {}): Promise<Result<StatistikSDM, DomainError>> {
    const scopedUnitIds = opts.unitKerjaIds;
    const [satkerList, pegawaiList] = await Promise.all([
      this.prisma.unitKerja.findMany({
        where: {
          deletedAt: null,
          kodeBps: { not: null },
          ...(scopedUnitIds ? { id: { in: scopedUnitIds } } : {}),
        },
        select: { id: true, name: true, kodeBps: true },
        orderBy: { kodeBps: "asc" },
      }),
      this.prisma.pegawai.findMany({
        where: {
          deletedAt: null,
          ...(scopedUnitIds ? { unitKerjaId: { in: scopedUnitIds } } : {}),
        },
        select: {
          unitKerjaId: true,
          jenisKelamin: true,
          statusKepegawaian: true,
          jenisJabatan: true,
          golongan: true,
          tanggalLahir: true,
          jabatan: true,
          jenjangJabatan: { select: { nama: true } },
        },
      }),
    ]);

    const now = new Date();
    const totalAcc = akumulatorBaru();
    const perSatkerAcc = new Map<string, Akumulator>(
      satkerList.map((s) => [s.id, akumulatorBaru()])
    );

    for (const p of pegawaiList) {
      tambah(totalAcc, p, now);
      const acc = perSatkerAcc.get(p.unitKerjaId);
      if (acc) tambah(acc, p, now);
    }

    const perSatker: Record<string, SatkerAgregat> = {};
    for (const [id, acc] of perSatkerAcc) perSatker[id] = finalize(acc);

    return ok({
      satkerList,
      totalAgregat: finalize(totalAcc),
      perSatker,
    });
  }
}
