import { StatusPegawai } from "@/generated/prisma/enums";

export interface PenugasanTahunInput {
  tglMulai: Date | null;
  tglSelesai: Date | null;
}

export interface ExistingAktualInput extends PenugasanTahunInput {
  formasiJabatanId: string;
  pegawai: {
    status: StatusPegawai;
    deletedAt: Date | null;
  };
}

export function getYearBounds(tahun: number): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(tahun, 0, 1)),
    end: new Date(Date.UTC(tahun, 11, 31, 23, 59, 59, 999)),
  };
}

export function isPenugasanEffectiveInYear(
  penugasan: PenugasanTahunInput,
  tahun: number
): boolean {
  const { start, end } = getYearBounds(tahun);
  const startsBeforeYearEnds =
    penugasan.tglMulai === null || penugasan.tglMulai <= end;
  const endsAfterYearStarts =
    penugasan.tglSelesai === null || penugasan.tglSelesai >= start;

  return startsBeforeYearEnds && endsAfterYearStarts;
}

export function isPegawaiAktifUntukAbk(pegawai: {
  status: StatusPegawai;
  deletedAt: Date | null;
}): boolean {
  return pegawai.status === StatusPegawai.AKTIF && pegawai.deletedAt === null;
}

export function countExistingAktualByFormasi(
  penugasan: ExistingAktualInput[],
  tahun: number
): Map<string, number> {
  const counts = new Map<string, number>();

  for (const row of penugasan) {
    if (
      !isPegawaiAktifUntukAbk(row.pegawai) ||
      !isPenugasanEffectiveInYear(row, tahun)
    ) {
      continue;
    }

    counts.set(
      row.formasiJabatanId,
      (counts.get(row.formasiJabatanId) ?? 0) + 1
    );
  }

  return counts;
}
