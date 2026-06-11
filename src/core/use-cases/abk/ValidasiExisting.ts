import { PrismaClient } from "@/generated/prisma/client";
import { countExistingAktualByFormasi } from "./effective-assignment";

/** Satu jabatan yang angka `existing`-nya tidak cocok dengan penugasan aktif. */
export interface ValidasiExistingBaris {
  formasiJabatanId: string;
  namaJabatan: string;
  satkerNama: string;
  existingTercatat: number;
  penugasanAktif: number;
  existingAktual: number;
  /** existingTercatat − existingAktual. Bukan nol berarti perlu rekonsiliasi. */
  selisih: number;
}

export interface ValidasiExistingResult {
  tahun: number | null;
  /** true bila seluruh angka `existing` cocok dengan penugasan aktif. */
  cocok: boolean;
  ketidaksesuaian: ValidasiExistingBaris[];
}

/**
 * Memeriksa silang angka `existing` (yang diketik manual dari spreadsheet ABK)
 * terhadap jumlah pegawai aktif yang penugasannya efektif pada tahun terkait.
 * Mengembalikan hanya jabatan yang tidak cocok — daftar kerja rekonsiliasi.
 */
export class ValidasiExisting {
  constructor(private readonly prisma: PrismaClient) {}

  async execute(tahun?: number): Promise<ValidasiExistingResult> {
    const targetTahun =
      tahun ??
      (
        await this.prisma.kebutuhanPegawai.aggregate({
          _max: { tahun: true },
        })
      )._max.tahun;

    if (targetTahun == null) {
      return { tahun: null, cocok: true, ketidaksesuaian: [] };
    }

    const rows = await this.prisma.kebutuhanPegawai.findMany({
      where: { tahun: targetTahun, formasiJabatan: { deletedAt: null } },
      select: {
        existing: true,
        formasiJabatan: {
          select: {
            id: true,
            namaJabatan: true,
            satker: { select: { name: true } },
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

    const ketidaksesuaian: ValidasiExistingBaris[] = [];
    for (const row of rows) {
      const formasi = row.formasiJabatan;
      const existingAktual =
        countExistingAktualByFormasi(formasi.penugasan, targetTahun).get(
          formasi.id
        ) ?? 0;
      if (existingAktual !== row.existing) {
        ketidaksesuaian.push({
          formasiJabatanId: formasi.id,
          namaJabatan: formasi.namaJabatan,
          satkerNama: formasi.satker.name,
          existingTercatat: row.existing,
          penugasanAktif: existingAktual,
          existingAktual,
          selisih: row.existing - existingAktual,
        });
      }
    }

    return {
      tahun: targetTahun,
      cocok: ketidaksesuaian.length === 0,
      ketidaksesuaian,
    };
  }
}
