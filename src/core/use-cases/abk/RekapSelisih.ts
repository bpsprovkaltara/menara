import { PrismaClient } from "@/generated/prisma/client";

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
  /** kebutuhan − existing; positif = kekurangan, negatif = kelebihan. */
  selisih: number;
  /** Jumlah jabatan (formasi) yang punya angka kebutuhan pada tahun itu. */
  jumlahJabatan: number;
}

export interface RekapSelisihTotal {
  kebutuhan: number;
  existing: number;
  selisih: number;
}

export interface RekapSelisihResult {
  baris: RekapSelisihBaris[];
  tahunTersedia: number[];
  total: RekapSelisihTotal;
}

/**
 * Agregasi gap ABK (Kebutuhan vs Existing) per satker × tahun.
 *
 * Sumber data adalah baris `kebutuhan_pegawai` (format panjang — satu baris per
 * jabatan per tahun). `selisih` dihitung di sini, tidak pernah disimpan, jadi
 * angkanya selalu konsisten dengan `kebutuhan`/`existing` terkini.
 */
export class RekapSelisih {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(filter: RekapSelisihFilter = {}): Promise<RekapSelisihResult> {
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
            satker: { select: { id: true, name: true, kodeBps: true } },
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
          selisih: 0,
          jumlahJabatan: 0,
        } satisfies RekapSelisihBaris);

      baris.kebutuhan += row.kebutuhan;
      baris.existing += row.existing;
      baris.selisih = baris.kebutuhan - baris.existing;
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
        selisih: acc.selisih + b.selisih,
      }),
      { kebutuhan: 0, existing: 0, selisih: 0 }
    );

    return {
      baris,
      tahunTersedia: [...tahunTersedia].sort((a, b) => a - b),
      total,
    };
  }
}
