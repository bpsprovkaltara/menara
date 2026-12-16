/**
 * Modul: Infrastructure: docx.ts
 * Tanggung jawab: Memastikan berkas berawalan ZIP benar-benar DOCX biasa tanpa
 * makro (ADR 0015, amandemen 2026-12-10). Server-only: memakai `node:zlib`.
 *
 * Yang dibaca hanya central directory (ukuran di local header bisa nol bila ada
 * data descriptor) dan `[Content_Types].xml`; bagian lain tidak pernah
 * dikembangkan, sehingga bom dekompresi tidak mungkin. Gagal tertutup: bentuk
 * ZIP yang tidak dikenal (ZIP64, terenkripsi, entri ganda) ditolak.
 */
import { inflateRawSync } from "node:zlib";

const EOCD = 0x06054b50;
const ZIP64_LOCATOR = 0x07064b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;
const ENTRI_MAKS = 2000;
const TOTAL_TAK_TERKOMPRES_MAKS = 100 * 1024 * 1024;
const CONTENT_TYPES_MAKS = 1024 * 1024;
const TIPE_DOKUMEN_UTAMA =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";

/** Bagian yang membawa kode atau objek tertanam; ditolak walau tipe kontennya biasa. */
const BAGIAN_DILARANG = /vbaproject|vbadata|\/activex\/|\/embeddings\/|customui|macrosheets/i;

interface Entri {
  nama: string;
  metode: number;
  ukuranKompres: number;
  ukuranAsli: number;
  offsetLocal: number;
}

function cariEocd(v: DataView): number {
  const awal = Math.max(0, v.byteLength - 22 - 0xffff);
  for (let i = v.byteLength - 22; i >= awal; i--) {
    if (v.getUint32(i, true) !== EOCD) continue;
    // Komentar harus persis menutup berkas: tidak ada data sisipan setelah EOCD.
    if (i + 22 + v.getUint16(i + 20, true) === v.byteLength) return i;
  }
  return -1;
}

function bacaEntri(isi: Uint8Array): Entri[] | null {
  const v = new DataView(isi.buffer, isi.byteOffset, isi.byteLength);
  const eocd = cariEocd(v);
  if (eocd < 0) return null;
  if (eocd >= 20 && v.getUint32(eocd - 20, true) === ZIP64_LOCATOR) return null;
  const jumlah = v.getUint16(eocd + 10, true);
  const ukuranCd = v.getUint32(eocd + 12, true);
  const offsetCd = v.getUint32(eocd + 16, true);
  if (jumlah === 0xffff || ukuranCd === 0xffffffff || offsetCd === 0xffffffff) return null;
  if (jumlah === 0 || jumlah > ENTRI_MAKS || offsetCd + ukuranCd > eocd) return null;

  const dekoder = new TextDecoder("utf-8", { fatal: true });
  const hasil: Entri[] = [];
  let p = offsetCd;
  for (let i = 0; i < jumlah; i++) {
    if (p + 46 > eocd || v.getUint32(p, true) !== CENTRAL) return null;
    const bendera = v.getUint16(p + 8, true);
    const panjangNama = v.getUint16(p + 28, true);
    const panjangLain = v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (bendera & 0x1) return null; // terenkripsi
    if (p + 46 + panjangNama + panjangLain > eocd) return null;
    let nama: string;
    try {
      nama = dekoder.decode(isi.subarray(p + 46, p + 46 + panjangNama));
    } catch {
      return null;
    }
    hasil.push({
      nama,
      metode: v.getUint16(p + 10, true),
      ukuranKompres: v.getUint32(p + 20, true),
      ukuranAsli: v.getUint32(p + 24, true),
      offsetLocal: v.getUint32(p + 42, true),
    });
    p += 46 + panjangNama + panjangLain;
  }
  return hasil;
}

function bacaTeks(isi: Uint8Array, e: Entri): string | null {
  if (e.ukuranAsli > CONTENT_TYPES_MAKS) return null;
  const v = new DataView(isi.buffer, isi.byteOffset, isi.byteLength);
  const o = e.offsetLocal;
  if (o + 30 > isi.byteLength || v.getUint32(o, true) !== LOCAL) return null;
  const mulai = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true);
  if (mulai + e.ukuranKompres > isi.byteLength) return null;
  const data = isi.subarray(mulai, mulai + e.ukuranKompres);
  try {
    const mentah =
      e.metode === 0 ? data : inflateRawSync(data, { maxOutputLength: CONTENT_TYPES_MAKS });
    return new TextDecoder("utf-8", { fatal: true }).decode(mentah);
  } catch {
    return null;
  }
}

function atribut(tag: string): Map<string, string> {
  const peta = new Map<string, string>();
  for (const m of tag.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    peta.set(m[1], m[2] ?? m[3] ?? "");
  }
  return peta;
}

/** `true` bila `isi` adalah DOCX sah: bagian utama bertipe dokumen biasa, tanpa makro atau objek tertanam. */
export function periksaDocx(isi: Uint8Array): boolean {
  const entri = bacaEntri(isi);
  if (!entri) return false;

  const nama = new Set<string>();
  let total = 0;
  for (const e of entri) {
    const kunci = e.nama.toLowerCase();
    if (nama.has(kunci)) return false; // entri ganda: pembaca berbeda bisa membaca isi berbeda
    nama.add(kunci);
    if (e.metode !== 0 && e.metode !== 8) return false;
    if (e.nama.startsWith("/") || e.nama.includes("\\") || e.nama.split("/").includes("..")) return false;
    if (BAGIAN_DILARANG.test(`/${e.nama}`)) return false;
    total += e.ukuranAsli;
    if (total > TOTAL_TAK_TERKOMPRES_MAKS) return false;
  }
  if (!nama.has("word/document.xml")) return false;

  const ct = entri.find((e) => e.nama === "[Content_Types].xml");
  if (!ct) return false;
  const xml = bacaTeks(isi, ct);
  if (xml === null || /macroenabled|vbaproject/i.test(xml)) return false;

  for (const m of xml.matchAll(/<Override\b[^>]*>/g)) {
    const a = atribut(m[0]);
    if (a.get("PartName") === "/word/document.xml") return a.get("ContentType") === TIPE_DOKUMEN_UTAMA;
  }
  return false;
}
