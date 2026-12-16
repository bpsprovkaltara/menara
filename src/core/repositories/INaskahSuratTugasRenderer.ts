import type { DataSuratTugas } from "@/core/services/naskah-surat-tugas";

/** Mengubah `DataSuratTugas` menjadi berkas DOCX. Menara tidak membuat PDF (spec surat tugas §9). */
export interface INaskahSuratTugasRenderer {
  render(data: DataSuratTugas): Promise<Uint8Array<ArrayBuffer>>;
}
