import { ValidationError, type DomainError } from "@/core/errors/domain-error";
import type { IPembacaTiketQuery, SatkerNaskahTermuat } from "@/core/repositories/IPembacaTiketQuery";
import type { SebutanPenandatangan } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";

export interface Penandatangan {
  pegawaiId: string;
  nama: string;
  /** Null bila kepala satker; "Plh."/"Plt." bila pegawai lain. */
  sebutan: SebutanPenandatangan | null;
}

/**
 * Penandatangan bawaan adalah kepala satker; pegawai lain wajib bersebutan Plh./Plt. dan aktif.
 * Dipakai saat dikunci dan saat mengunduh draf, jadi pergantian kepala tidak perlu ditulis ke baris.
 */
export async function tentukanPenandatangan(
  pembaca: IPembacaTiketQuery,
  satker: SatkerNaskahTermuat,
  pilihanId: string | null,
  sebutan: SebutanPenandatangan | null,
): Promise<Result<Penandatangan, DomainError>> {
  const id = pilihanId ?? satker.kepalaId;
  if (!id) {
    return err(
      new ValidationError("Kepala satker belum ditetapkan; pilih penandatangan.", {
        alasan: "PENANDATANGAN_KOSONG",
      }),
    );
  }
  if (id === satker.kepalaId && satker.kepalaNama) {
    return ok({ pegawaiId: id, nama: satker.kepalaNama, sebutan: null });
  }
  const [pegawai] = await pembaca.muatPegawaiAktif([id]);
  if (!pegawai) {
    return err(
      new ValidationError("Penandatangan tidak ditemukan atau tidak aktif.", {
        alasan: "PENANDATANGAN_TIDAK_AKTIF",
      }),
    );
  }
  if (!sebutan) {
    return err(
      new ValidationError("Penandatangan selain kepala satker wajib bersebutan Plh. atau Plt.", {
        alasan: "PENANDATANGAN_SEBUTAN_WAJIB",
      }),
    );
  }
  return ok({ pegawaiId: id, nama: pegawai.nama, sebutan });
}
