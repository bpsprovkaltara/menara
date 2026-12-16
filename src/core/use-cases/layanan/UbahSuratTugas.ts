import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  type DomainError,
} from "@/core/errors/domain-error";
import { TEKS_SURAT_TUGAS_DIPERBARUI, type IsianSuratTugas } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, type DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";
import { susunSuratTugas } from "./susun-surat-tugas";

/** Pemohon menyunting permintaannya selagi TERBUKA (spec surat tugas §6). */
export class UbahSuratTugas {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    suratTugas: IsianSuratTugas;
  }): Promise<Result<{ id: string }, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, pegawaiId, peranSaya } = berizin.value;

    if (tiket.jenisPermintaan !== "SURAT_TUGAS") {
      return err(new NotFoundError("Data surat tugas tidak ditemukan"));
    }
    if (peranSaya !== "PEMILIK") {
      return err(new AuthorizationError("Hanya pemohon yang dapat mengubah data ini", { alasan: "AKTOR" }));
    }
    const terkunci = () =>
      err(
        new ConflictError("Data hanya dapat diubah sebelum tiket diproses", {
          alasan: "SURAT_TUGAS_TERKUNCI",
        }),
      );
    if (tiket.status !== "TERBUKA") return terkunci();

    const susunan = await susunSuratTugas(this.deps.pembaca, input.suratTugas);
    if (!susunan.ok) return susunan;

    const tersimpan = await this.deps.tiket.ubahSuratTugas({
      tiketId: tiket.id,
      penulisPegawaiId: pegawaiId,
      ...susunan.value,
      entri: TEKS_SURAT_TUGAS_DIPERBARUI,
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "UPDATE",
        before: null,
        after: { jenisPermintaan: "SURAT_TUGAS" },
      },
    });
    return tersimpan ? ok({ id: tiket.id }) : terkunci();
  }
}
