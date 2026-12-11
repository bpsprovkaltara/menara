/**
 * Modul: Infrastructure: DocxtemplaterSuratTugasRenderer.ts
 * Tanggung jawab: Mengisi templat DOCX surat tugas dengan `DataSuratTugas` (spec
 * surat tugas §9). Nilai di-escape XML oleh docxtemplater; templat tidak memakai
 * tag mentah `{@…}`, sehingga teks pengguna tidak dapat menyisipkan markup Word.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";
import type { INaskahSuratTugasRenderer } from "@/core/repositories/INaskahSuratTugasRenderer";
import type { DataSuratTugas } from "@/core/services/naskah-surat-tugas";

/** Dilacak untuk build standalone lewat `outputFileTracingIncludes` di next.config.ts. */
export const BERKAS_TEMPLAT = "src/infrastructure/naskah/templates/surat-tugas.docx";

/** Karakter kontrol yang tidak sah di XML 1.0 merusak berkas, jadi dibuang dari semua nilai. */
const KONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

function bersihkan<T>(nilai: T): T {
  if (typeof nilai === "string") return nilai.replace(KONTROL, "") as T;
  if (Array.isArray(nilai)) return nilai.map(bersihkan) as T;
  if (nilai && typeof nilai === "object") {
    return Object.fromEntries(Object.entries(nilai).map(([k, v]) => [k, bersihkan(v)])) as T;
  }
  return nilai;
}

export class DocxtemplaterSuratTugasRenderer implements INaskahSuratTugasRenderer {
  constructor(private readonly berkasTemplat = path.join(process.cwd(), BERKAS_TEMPLAT)) {}

  async render(data: DataSuratTugas): Promise<Uint8Array<ArrayBuffer>> {
    const doc = new Docxtemplater(new PizZip(await readFile(this.berkasTemplat)), {
      paragraphLoop: true,
      linebreaks: true,
      nullGetter: () => "",
    });
    doc.render(bersihkan(data));
    return doc.getZip().generate({ type: "uint8array", compression: "DEFLATE" }) as Uint8Array<ArrayBuffer>;
  }
}
