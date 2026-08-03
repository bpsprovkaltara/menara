import { StatusPegawai } from "@/generated/prisma/enums";
import { effectiveOnDate } from "./workforce-snapshot";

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

export function isPegawaiAktifUntukAbk(pegawai: {
  status: StatusPegawai;
  deletedAt: Date | null;
}): boolean {
  return pegawai.status === StatusPegawai.AKTIF && pegawai.deletedAt === null;
}

export function countExistingAktualByFormasi(
  penugasan: ExistingAktualInput[],
  tanggalAcuan: Date
): Map<string, number> {
  const counts = new Map<string, number>();

  for (const row of penugasan) {
    if (
      !isPegawaiAktifUntukAbk(row.pegawai) ||
      !effectiveOnDate(row, tanggalAcuan)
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
