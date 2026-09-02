import { StatusPegawai } from "@/generated/prisma/client";

export type KodeAnomaliTim = "PEGAWAI_TIDAK_AKTIF" | "PEGAWAI_DIHAPUS";

export interface AnomaliTim {
  kode: KodeAnomaliTim;
}

/**
 * Deteksi anomali status pegawai pada keanggotaan tim. Murni — hanya status
 * dan soft-delete; LUAR_SATKER tidak lagi relevan (tim org-wide).
 *
 * Anomali hanya dilaporkan, tidak diperbaiki otomatis — pola `drift`
 * `kepemimpinan-unit.ts`.
 */
export function ringkasAnomaliTim(pegawai: {
  status: StatusPegawai;
  deletedAt: Date | null;
}): AnomaliTim[] {
  const hasil: AnomaliTim[] = [];
  if (pegawai.status !== StatusPegawai.AKTIF) {
    hasil.push({ kode: "PEGAWAI_TIDAK_AKTIF" });
  }
  if (pegawai.deletedAt !== null) {
    hasil.push({ kode: "PEGAWAI_DIHAPUS" });
  }
  return hasil;
}
