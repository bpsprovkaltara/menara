import { PrismaClient } from "@/generated/prisma/client";
import { countExistingAktualByFormasi } from "./effective-assignment";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

export interface RekapSelisihFilter {
  tahun?: number;
  satkerId?: string;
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
}

export interface RekapSelisihTotal {
  kebutuhan: number;
  existing: number;
  existingAktual: number;
  selisihAktual: number;
  selisihManual: number;
  selisih: number;
}

export interface RekapSelisihResult {
  baris: RekapSelisihBaris[];
  tahunTersedia: number[];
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
  constructor(private readonly prisma: PrismaClient) {}

  async execute(filter: RekapSelisihFilter = {}): Promise<Result<RekapSelisihResult, DomainError>> {
    const rows = await this.prisma.kebutuhanPegawai.findMany({
      where: {
        ...(filter.tahun ? { tahun: filter.tahun } : {}),
        formasiJabatan: {
          deletedAt: null,
          ...(filter.satkerId ? { satkerId: filter.satkerId } : {}),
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
    });

    const peta = new Map<string, RekapSelisihBaris>();
    const tahunTersedia = new Set<number>();

    for (const row of rows) {
      tahunTersedia.add(row.tahun);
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
        } satisfies RekapSelisihBaris);

      const existingAktual =
        countExistingAktualByFormasi(
          row.formasiJabatan.penugasan,
          row.tahun
        ).get(row.formasiJabatan.id) ?? 0;

      baris.kebutuhan += row.kebutuhan;
      baris.existing += row.existing;
      baris.existingAktual += existingAktual;
      baris.selisihAktual = baris.kebutuhan - baris.existingAktual;
      baris.selisihManual = baris.kebutuhan - baris.existing;
      baris.selisih = baris.selisihAktual;
      baris.jumlahJabatan += 1;
      peta.set(kunci, baris);
    }

    const baris = [...peta.values()].sort(
      (a, b) =>
        a.tahun - b.tahun ||
        (a.satkerKode ?? "").localeCompare(b.satkerKode ?? "")
    );

    const total = baris.reduce<RekapSelisihTotal>(
      (acc, b) => ({
        kebutuhan: acc.kebutuhan + b.kebutuhan,
        existing: acc.existing + b.existing,
        existingAktual: acc.existingAktual + b.existingAktual,
        selisihAktual: acc.selisihAktual + b.selisihAktual,
        selisihManual: acc.selisihManual + b.selisihManual,
        selisih: acc.selisih + b.selisihAktual,
      }),
      {
        kebutuhan: 0,
        existing: 0,
        existingAktual: 0,
        selisihAktual: 0,
        selisihManual: 0,
        selisih: 0,
      }
    );

    return ok({
      baris,
      tahunTersedia: [...tahunTersedia].sort((a, b) => a - b),
      total,
    });
  }
}
