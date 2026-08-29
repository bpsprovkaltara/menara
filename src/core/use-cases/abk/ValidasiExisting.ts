import { PrismaClient } from "@/generated/prisma/client";
import {
  classifyWorkforceSnapshot,
  referenceDateForYear,
} from "./workforce-snapshot";
import type { DomainError } from "@/core/errors/domain-error";
import { ok, type Result } from "@/shared-kernel/result";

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

  async execute(
    tahun?: number,
    satkerId?: string
  ): Promise<Result<ValidasiExistingResult, DomainError>> {
    const targetTahun =
      tahun ??
      (
        await this.prisma.kebutuhanPegawai.aggregate({
          _max: { tahun: true },
        })
      )._max.tahun;

    if (targetTahun == null) {
      return ok({ tahun: null, cocok: true, ketidaksesuaian: [] });
    }

    const [rows, allFormasi, allPegawai, allAssignments] = await Promise.all([
      this.prisma.kebutuhanPegawai.findMany({
      where: {
        tahun: targetTahun,
        formasiJabatan: {
          deletedAt: null,
          ...(satkerId ? { satkerId } : {}),
        },
      },
      select: {
        existing: true,
        formasiJabatan: {
          select: {
            id: true,
            jabatan: { select: { nama: true } },
            satker: { select: { id: true, name: true } },
          },
        },
      },
      }),
      this.prisma.formasiJabatan.findMany({
        where: { deletedAt: null },
        select: { id: true, satkerId: true },
      }),
      this.prisma.pegawai.findMany({
        where: { status: "AKTIF", deletedAt: null },
        select: {
          id: true,
          unitKerjaId: true,
          status: true,
          statusKepegawaian: true,
          deletedAt: true,
        },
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

    const ketidaksesuaian: ValidasiExistingBaris[] = [];
    const tanggalAcuan = referenceDateForYear(targetTahun, new Date());
    const workforce = classifyWorkforceSnapshot({
      tanggalAcuan,
      formasi: allFormasi,
      pegawai: allPegawai,
      penugasan: allAssignments,
    });
    for (const row of rows) {
      const formasi = row.formasiJabatan;
      const existingAktual = Object.values(workforce.byEmployeeId).filter(
        (employee) =>
          employee.bucket === "terpetakan" &&
          employee.formasiJabatanId === formasi.id
      ).length;
      if (existingAktual !== row.existing) {
        ketidaksesuaian.push({
          formasiJabatanId: formasi.id,
          namaJabatan: formasi.jabatan.nama,
          satkerNama: formasi.satker.name,
          existingTercatat: row.existing,
          penugasanAktif: existingAktual,
          existingAktual,
          selisih: row.existing - existingAktual,
        });
      }
    }

    return ok({
      tahun: targetTahun,
      cocok: ketidaksesuaian.length === 0,
      ketidaksesuaian,
    });
  }
}
