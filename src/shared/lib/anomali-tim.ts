import type { KeanggotaanTim } from "@/core/entities/KeanggotaanTim";
import { StatusPegawai } from "@/generated/prisma/client";

export type KodeAnomaliTim =
  | "LUAR_SATKER"
  | "PEGAWAI_TIDAK_AKTIF"
  | "PEGAWAI_DIHAPUS";

export interface AnomaliTim {
  kode: KodeAnomaliTim;
}

/**
 * Deteksi anomali satu baris keanggotaan tim. Murni: subtree unit tim sudah
 * dihitung pemanggil (`kumpulkanSubtreeUnit`) supaya fungsi testable tanpa DB.
 *
 * Anomali hanya dilaporkan, tidak diperbaiki otomatis — pola `drift`
 * `kepemimpinan-unit.ts`.
 */
export function ringkasAnomaliTim(
  anggota: KeanggotaanTim,
  _tim: { unitKerjaId: string },
  pegawai: {
    unitKerjaId: string;
    status: StatusPegawai;
    deletedAt: Date | null;
  },
  subtreeUnitIds: ReadonlySet<string>,
): AnomaliTim[] {
  const hasil: AnomaliTim[] = [];
  // SECONDARY lintas satker sah — tidak pernah LUAR_SATKER (spec §5.4, #10).
  if (anggota.utama && !subtreeUnitIds.has(pegawai.unitKerjaId)) {
    hasil.push({ kode: "LUAR_SATKER" });
  }
  if (pegawai.status !== StatusPegawai.AKTIF) {
    hasil.push({ kode: "PEGAWAI_TIDAK_AKTIF" });
  }
  if (pegawai.deletedAt !== null) {
    hasil.push({ kode: "PEGAWAI_DIHAPUS" });
  }
  return hasil;
}
