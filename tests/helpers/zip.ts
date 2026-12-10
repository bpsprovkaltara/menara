/** Pembangun ZIP/DOCX minimal untuk uji dan journey; bukan kode produksi. */
import { deflateRawSync } from "node:zlib";

export interface BagianZip {
  nama: string;
  isi: string | Uint8Array;
  /** 0 = simpan, 8 = deflate (bawaan). */
  metode?: 0 | 8;
  terenkripsi?: boolean;
}

const crc32 = (() => {
  const tabel = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  return (b: Uint8Array) => {
    let c = 0xffffffff;
    for (const x of b) c = tabel[(c ^ x) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

export function buatZip(bagian: readonly BagianZip[], opsi: { komentar?: string; sisipanSetelahEocd?: boolean } = {}): Uint8Array {
  const enc = new TextEncoder();
  const lokal: Uint8Array[] = [];
  const pusat: Uint8Array[] = [];
  let offset = 0;
  for (const b of bagian) {
    const nama = enc.encode(b.nama);
    const asli = typeof b.isi === "string" ? enc.encode(b.isi) : b.isi;
    const metode = b.metode ?? 8;
    const data = metode === 8 ? new Uint8Array(deflateRawSync(asli)) : asli;
    const bendera = b.terenkripsi ? 1 : 0;
    const kepala = new DataView(new ArrayBuffer(30));
    kepala.setUint32(0, 0x04034b50, true);
    kepala.setUint16(4, 20, true);
    kepala.setUint16(6, bendera, true);
    kepala.setUint16(8, metode, true);
    kepala.setUint32(14, crc32(asli), true);
    kepala.setUint32(18, data.length, true);
    kepala.setUint32(22, asli.length, true);
    kepala.setUint16(26, nama.length, true);
    lokal.push(new Uint8Array(kepala.buffer), nama, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, bendera, true);
    c.setUint16(10, metode, true);
    c.setUint32(16, crc32(asli), true);
    c.setUint32(20, data.length, true);
    c.setUint32(24, asli.length, true);
    c.setUint16(28, nama.length, true);
    c.setUint32(42, offset, true);
    pusat.push(new Uint8Array(c.buffer), nama);
    offset += 30 + nama.length + data.length;
  }
  const ukuranPusat = pusat.reduce((n, p) => n + p.length, 0);
  const komentar = enc.encode(opsi.komentar ?? "");
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, bagian.length, true);
  e.setUint16(10, bagian.length, true);
  e.setUint32(12, ukuranPusat, true);
  e.setUint32(16, offset, true);
  e.setUint16(20, komentar.length, true);
  const bagianAkhir = [...lokal, ...pusat, new Uint8Array(e.buffer), komentar];
  if (opsi.sisipanSetelahEocd) bagianAkhir.push(enc.encode("EXTRA"));
  const hasil = new Uint8Array(bagianAkhir.reduce((n, p) => n + p.length, 0));
  let p = 0;
  for (const x of bagianAkhir) {
    hasil.set(x, p);
    p += x.length;
  }
  return hasil;
}

const TIPE_DOKUMEN = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";

export function contentTypes(tipeUtama = TIPE_DOKUMEN): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${tipeUtama}"/></Types>`;
}

/** DOCX minimal yang dikenali pemeriksa; `tambahan` menyisipkan bagian lain. */
export function buatDocx(tambahan: readonly BagianZip[] = [], tipeUtama?: string): Uint8Array {
  return buatZip([
    { nama: "[Content_Types].xml", isi: contentTypes(tipeUtama) },
    { nama: "_rels/.rels", isi: "<Relationships/>" },
    { nama: "word/document.xml", isi: "<w:document/>" },
    ...tambahan,
  ]);
}
