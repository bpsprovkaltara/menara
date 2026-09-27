import { StatusPegawai } from "@/generated/prisma/enums";

export type AlasanKetuaTidakLayak =
  | "TIDAK_AKTIF"
  | "SATKER_BERBEDA"
  | "JABATAN_BERBEDA"
  | "SUDAH_ADA_KETUA";

export function nilaiKelayakanKetuaTim(
  tim: { jabatanKetuaId: string | null },
  keanggotaan: { unitKerjaId: string; peranKetua: boolean },
  pegawai: {
    status: StatusPegawai;
    unitKerjaId: string;
    jabatanId: string | null;
  },
  ketuaAktifLain: boolean,
): AlasanKetuaTidakLayak[] {
  if (tim.jabatanKetuaId === null || !keanggotaan.peranKetua) return [];

  const alasan: AlasanKetuaTidakLayak[] = [];
  if (pegawai.status !== StatusPegawai.AKTIF) alasan.push("TIDAK_AKTIF");
  if (pegawai.unitKerjaId !== keanggotaan.unitKerjaId) {
    alasan.push("SATKER_BERBEDA");
  }
  if (pegawai.jabatanId !== tim.jabatanKetuaId) {
    alasan.push("JABATAN_BERBEDA");
  }
  if (ketuaAktifLain) alasan.push("SUDAH_ADA_KETUA");
  return alasan;
}
