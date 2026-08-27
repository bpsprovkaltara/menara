/**
 * Modul: Helper keanggotaan tim
 * Tanggung jawab: Mapping record Prisma → entity + aritmetika tanggal UTC,
 * dipakai bersama use case keanggotaan yang bertransaksi.
 */

import { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";

export type KeanggotaanRow = {
  id: string;
  timKerjaId: string;
  pegawaiId: string;
  peran: "KETUA" | "WAKIL" | "ANGGOTA";
  jenis: "PRIMARY" | "SECONDARY";
  sumber: "MANUAL" | "PENGAJUAN" | "KIPAPP";
  tglMulai: Date;
  tglSelesai: Date | null;
  keterangan: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function mapKeanggotaanToEntity(raw: KeanggotaanRow): KeanggotaanTim {
  return KeanggotaanTim.reconstitute({ ...raw });
}

/** Tambah/mundur hari di UTC midnight — konsisten dgn effectiveOnDate. */
export function tambahHari(tanggal: Date, deltaHari: number): Date {
  const t = new Date(tanggal.getTime());
  t.setUTCDate(t.getUTCDate() + deltaHari);
  return t;
}
