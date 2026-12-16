import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  type DomainError,
} from "@/core/errors/domain-error";
import type { SuratTugasTermuat } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatTiketBerizin, type TiketBerizin } from "./muat-tiket-berizin";

/**
 * Pintu bersama sunting, kunci, dan buka kunci oleh petugas (spec surat tugas §8.2–8.3):
 * tiket SURAT_TUGAS yang dapat dilihat, penjawabnya adalah pemanggil, dan statusnya DIPROSES.
 * Tiket yang tidak boleh dilihat tetap 404 seragam (dari `muatTiketBerizin`).
 */
export async function muatSuratTugasPetugas(
  deps: DepsTiket,
  userId: string,
  tiketId: string,
): Promise<Result<{ berizin: TiketBerizin; surat: SuratTugasTermuat }, DomainError>> {
  const berizin = await muatTiketBerizin(deps, userId, tiketId);
  if (!berizin.ok) return berizin;
  const { tiket, peranSaya } = berizin.value;
  const surat =
    tiket.jenisPermintaan === "SURAT_TUGAS" ? await deps.tiket.muatSuratTugas(tiket.id) : null;
  if (!surat) return err(new NotFoundError("Data surat tugas tidak ditemukan"));
  if (peranSaya !== "PENJAWAB") {
    return err(new AuthorizationError("Hanya petugas penjawab yang dapat menyiapkan naskah", { alasan: "AKTOR" }));
  }
  if (tiket.status !== "DIPROSES") {
    return err(
      new ConflictError("Naskah hanya disiapkan selagi tiket diproses", { alasan: "BUKAN_DIPROSES" }),
    );
  }
  return ok({ berizin: berizin.value, surat });
}
