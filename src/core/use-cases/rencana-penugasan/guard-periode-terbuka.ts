import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
import { ConflictError } from "@/core/errors/domain-error";

/**
 * Dipakai Update/DeleteRencanaPenugasan: rencana dengan `periodeId` null
 * (baris lama sebelum konsep periode ada) tidak punya apa pun untuk
 * digerbang — selalu lolos. Rencana dengan periode yang sudah difinalisasi
 * tidak boleh diubah/dihapus lagi.
 */
export function periodeTerkunciError(
  periode: PeriodePerencanaan | null
): ConflictError | null {
  if (periode && periode.finalisasiPada !== null) {
    return new ConflictError(
      "Periode ini sudah difinalisasi — rencana tidak bisa diubah/dihapus."
    );
  }
  return null;
}
