import { ConflictError, ValidationError, type DomainError } from "@/core/errors/domain-error";
import type { LampiranBaru } from "@/core/repositories/ITiketStore";
import { TEKS_NASKAH_FINAL } from "@/core/services/surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import { jamSekarang, periksaPesan, type DepsTiket } from "./deps";
import { muatSuratTugasPetugas } from "./muat-surat-tugas-petugas";

/**
 * "Unggah naskah final": naskah yang sudah ditandatangani di luar Menara menutup tiket sebagai
 * DIKABULKAN (spec surat tugas §8.5). Satu-satunya jalan ke DIKABULKAN untuk SURAT_TUGAS.
 */
export class UnggahNaskahFinal {
  constructor(private readonly deps: DepsTiket) {}

  async execute(input: {
    userId: string;
    tiketId: string;
    lampiran: readonly LampiranBaru[];
  }): Promise<Result<{ id: string }, DomainError>> {
    const pesanSalah = periksaPesan(null, input.lampiran);
    if (pesanSalah) return err(pesanSalah);
    // Tipe sudah dibaca dari magic bytes oleh infrastruktur; aturan "satu PDF" milik domain.
    const [berkas] = input.lampiran;
    if (input.lampiran.length !== 1 || berkas?.mimeType !== "application/pdf") {
      return err(
        new ValidationError("Naskah final harus tepat satu berkas PDF.", { alasan: "NASKAH_FINAL_HARUS_PDF" }),
      );
    }

    const dimuat = await muatSuratTugasPetugas(this.deps, input.userId, input.tiketId);
    if (!dimuat.ok) return dimuat;
    const { berizin, surat } = dimuat.value;
    const { tiket, pegawaiId } = berizin;
    if (!surat.siapTtdPada) {
      return err(
        new ConflictError("Naskah belum siap ditandatangani", { alasan: "BELUM_DIKUNCI" }),
      );
    }

    const tersimpan = await this.deps.tiket.selesaikanSuratTugas({
      tiketId: tiket.id,
      penulisPegawaiId: pegawaiId,
      siapTtdPadaDibaca: surat.siapTtdPada,
      entri: TEKS_NASKAH_FINAL,
      lampiran: berkas,
      pada: jamSekarang(this.deps),
      audit: {
        actorUserId: input.userId,
        action: "STATUS",
        before: { status: "DIPROSES" },
        after: { status: "DIKABULKAN", jenisPermintaan: "SURAT_TUGAS" },
      },
    });
    return tersimpan
      ? ok({ id: tiket.id })
      : err(new ConflictError("Status tiket sudah berubah", { alasan: "STATUS_SUDAH_BERUBAH" }));
  }
}
