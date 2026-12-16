import { ConflictError, NotFoundError, type DomainError } from "@/core/errors/domain-error";
import type { INaskahSuratTugasRenderer } from "@/core/repositories/INaskahSuratTugasRenderer";
import { susunDataSuratTugas } from "@/core/services/naskah-surat-tugas";
import { err, ok, type Result } from "@/shared-kernel/result";
import type { DepsTiket } from "./deps";
import { muatTiketBerizin } from "./muat-tiket-berizin";
import { tentukanPenandatangan } from "./tentukan-penandatangan";

export const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/**
 * Unduh DOCX (spec surat tugas §8.4). Hanya petugas penjawab; semua pihak lain, pemilik
 * termasuk, mendapat 404 seragam. Dibuat saat diminta dan tidak disimpan.
 */
export class UnduhNaskahSuratTugas {
  constructor(
    private readonly deps: DepsTiket,
    private readonly renderer: INaskahSuratTugasRenderer,
  ) {}

  async execute(input: {
    userId: string;
    tiketId: string;
  }): Promise<Result<{ isi: Uint8Array<ArrayBuffer>; namaTampil: string; mimeType: string }, DomainError>> {
    const berizin = await muatTiketBerizin(this.deps, input.userId, input.tiketId);
    if (!berizin.ok) return berizin;
    const { tiket, peranSaya } = berizin.value;
    const surat =
      peranSaya === "PENJAWAB" && tiket.jenisPermintaan === "SURAT_TUGAS"
        ? await this.deps.tiket.muatSuratTugas(tiket.id)
        : null;
    if (!surat) return err(new NotFoundError("Tiket tidak ditemukan"));
    if (tiket.status !== "DIPROSES") {
      return err(new ConflictError("Naskah hanya dapat diunduh selagi tiket diproses", { alasan: "BUKAN_DIPROSES" }));
    }

    const satker = await this.deps.pembaca.muatSatkerNaskah(tiket.satkerId);
    if (!satker) return err(new NotFoundError("Tiket tidak ditemukan"));
    // Dikunci: nama beku. Belum: nama saat ini, atau titik-titik bila belum ada penandatangan.
    let nama = surat.penandatanganNama;
    if (!nama) {
      const ttd = await tentukanPenandatangan(
        this.deps.pembaca,
        satker,
        surat.penandatanganPegawaiId,
        surat.penandatanganSebutan,
      );
      nama = ttd.ok ? ttd.value.nama : "………………";
    }
    const data = susunDataSuratTugas(surat, satker, nama);
    return ok({
      isi: await this.renderer.render(data),
      namaTampil: `surat-tugas-${tiket.id.slice(0, 8)}.docx`,
      mimeType: MIME_DOCX,
    });
  }
}
