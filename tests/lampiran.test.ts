import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import {
  BATAS_LAMPIRAN,
  bersihkanNamaBerkas,
  deteksiMime,
  periksaUkuranDanJumlah,
  validasiLampiran,
} from "@/shared/utils/lampiran";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);

function sebesar(ukuran: number, kepala = PDF): Uint8Array<ArrayBuffer> {
  const isi = new Uint8Array(ukuran);
  isi.set(kepala.subarray(0, Math.min(kepala.length, ukuran)));
  return isi;
}

describe("deteksiMime", () => {
  it("mengenali PDF, JPEG, dan PNG dari magic bytes", () => {
    assert.equal(deteksiMime(PDF), "application/pdf");
    assert.equal(deteksiMime(JPEG), "image/jpeg");
    assert.equal(deteksiMime(PNG), "image/png");
  });

  it("menolak tipe lain dan isi yang terlalu pendek", () => {
    assert.equal(deteksiMime(new TextEncoder().encode("<svg></svg>")), null);
    assert.equal(deteksiMime(new Uint8Array([0x25, 0x50])), null);
    assert.equal(deteksiMime(new Uint8Array()), null);
  });
});

describe("bersihkanNamaBerkas", () => {
  it("membuang path, termasuk solidus lebar yang baru muncul setelah NFKC", () => {
    assert.equal(bersihkanNamaBerkas("../../etc/sk.pdf", "application/pdf"), "sk.pdf");
    assert.equal(bersihkanNamaBerkas("C:\\data\\sk.pdf", "application/pdf"), "sk.pdf");
    assert.equal(bersihkanNamaBerkas("a\uFF0Fb\uFF0Fsk.pdf", "application/pdf"), "sk.pdf");
  });

  it("membuang karakter kontrol (mencegah injeksi header CR/LF)", () => {
    assert.equal(
      bersihkanNamaBerkas("sk\r\nSet-Cookie: x\u0000.pdf", "application/pdf"),
      "skSet-Cookie: x.pdf",
    );
  });

  it("membuang karakter format/bidi (mencegah nama palsu seperti RLO)", () => {
    assert.equal(bersihkanNamaBerkas("sk\u202Egnp.pdf", "application/pdf"), "skgnp.pdf");
    assert.equal(bersihkanNamaBerkas("a\u200Eb\u2066c\u2069\uFEFF.pdf", "application/pdf"), "abc.pdf");
  });

  it("membatasi 120 code point tanpa memotong pasangan surrogate", () => {
    const nama = bersihkanNamaBerkas(`${"😀".repeat(200)}.pdf`, "application/pdf");
    assert.equal(Array.from(nama).length, 120);
    assert.ok(nama.endsWith(".pdf"));
    assert.ok(!/[\uD800-\uDBFF]$/.test(nama.slice(0, -4)));
  });

  it("menyesuaikan ekstensi dengan tipe dari isi", () => {
    assert.equal(bersihkanNamaBerkas("foto.pdf", "image/png"), "foto.png");
    assert.equal(bersihkanNamaBerkas("foto", "image/jpeg"), "foto.jpg");
    assert.equal(bersihkanNamaBerkas("foto.JPEG", "image/jpeg"), "foto.JPEG");
  });

  it("memberi nama cadangan bila hasilnya kosong", () => {
    assert.equal(bersihkanNamaBerkas("../", "application/pdf"), "lampiran.pdf");
    assert.equal(bersihkanNamaBerkas("\u0001\u0002", "image/png"), "lampiran.png");
  });
});

describe("periksaUkuranDanJumlah", () => {
  it("5 MB tepat lolos, 5 MB + 1 byte ditolak", () => {
    assert.equal(periksaUkuranDanJumlah([{ ukuran: BATAS_LAMPIRAN.ukuranMaks }]), null);
    assert.equal(
      periksaUkuranDanJumlah([{ ukuran: 10 }, { ukuran: BATAS_LAMPIRAN.ukuranMaks + 1 }])?.alasan,
      "LAMPIRAN_TERLALU_BESAR",
    );
  });

  it("berkas kosong ditolak", () => {
    assert.equal(periksaUkuranDanJumlah([{ ukuran: 0 }])?.alasan, "LAMPIRAN_KOSONG");
  });

  it("4 berkas ditolak, 3 lolos", () => {
    const tiga = [{ ukuran: 1 }, { ukuran: 1 }, { ukuran: 1 }];
    assert.equal(periksaUkuranDanJumlah(tiga), null);
    assert.equal(
      periksaUkuranDanJumlah([...tiga, { ukuran: 1 }])?.alasan,
      "LAMPIRAN_TERLALU_BANYAK",
    );
  });

  it("pesan galat menyebut urutan, bukan nama berkas", () => {
    const galat = periksaUkuranDanJumlah([{ ukuran: 1 }, { ukuran: 0 }]);
    assert.match(galat?.pesan ?? "", /ke-2/);
  });
});

describe("validasiLampiran", () => {
  it("menerima tiga tipe dan mengambil tipe dari isi", () => {
    const hasil = validasiLampiran([
      { nama: "sk.pdf", isi: PDF },
      { nama: "foto.jpg", isi: JPEG },
      { nama: "scan.png", isi: PNG },
    ]);
    assert.equal(hasil.ok, true);
    if (!hasil.ok) return;
    assert.deepEqual(
      hasil.value.map((l) => [l.namaTampil, l.mimeType, l.ukuran]),
      [
        ["sk.pdf", "application/pdf", PDF.length],
        ["foto.jpg", "image/jpeg", JPEG.length],
        ["scan.png", "image/png", PNG.length],
      ],
    );
  });

  it("berkas .pdf berisi PNG disimpan sebagai image/png (ekstensi tidak dipercaya)", () => {
    const hasil = validasiLampiran([{ nama: "palsu.pdf", isi: PNG }]);
    assert.equal(hasil.ok, true);
    if (hasil.ok) {
      assert.equal(hasil.value[0]?.mimeType, "image/png");
      assert.equal(hasil.value[0]?.namaTampil, "palsu.png");
    }
  });

  it("menolak tipe yang tidak diizinkan", () => {
    const hasil = validasiLampiran([{ nama: "a.pdf", isi: new Uint8Array(new TextEncoder().encode("MZ...")) }]);
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.alasan, "LAMPIRAN_TIPE_TIDAK_DIIZINKAN");
  });

  it("menolak ukuran dan jumlah sebelum memeriksa tipe", () => {
    const besar = validasiLampiran([{ nama: "a.pdf", isi: sebesar(BATAS_LAMPIRAN.ukuranMaks + 1) }]);
    assert.equal(!besar.ok && besar.error.alasan, "LAMPIRAN_TERLALU_BESAR");
    const pas = validasiLampiran([{ nama: "a.pdf", isi: sebesar(BATAS_LAMPIRAN.ukuranMaks) }]);
    assert.equal(pas.ok, true);
    const kosong = validasiLampiran([{ nama: "a.pdf", isi: new Uint8Array() }]);
    assert.equal(!kosong.ok && kosong.error.alasan, "LAMPIRAN_KOSONG");
  });

  it("daftar kosong sah", () => {
    assert.deepEqual(validasiLampiran([]), { ok: true, value: [] });
  });
});
