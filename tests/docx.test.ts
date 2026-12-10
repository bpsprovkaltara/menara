import assert from "node:assert/strict";
import { describe, it } from "bun:test";
import { periksaDocx } from "@/infrastructure/layanan/docx";
import { MIME_DOCX, validasiLampiran } from "@/shared/utils/lampiran";
import { buatDocx, buatZip, contentTypes } from "./helpers/zip";

describe("periksaDocx", () => {
  it("menerima DOCX biasa (deflate dan simpan)", () => {
    assert.equal(periksaDocx(buatDocx()), true);
    const simpan = buatZip([
      { nama: "[Content_Types].xml", isi: contentTypes(), metode: 0 },
      { nama: "word/document.xml", isi: "<w:document/>", metode: 0 },
    ]);
    assert.equal(periksaDocx(simpan), true);
  });

  it("menolak .docm (tipe makro) dan .dotx (templat)", () => {
    assert.equal(
      periksaDocx(buatDocx([], "application/vnd.ms-word.document.macroEnabled.main+xml")),
      false,
    );
    assert.equal(
      periksaDocx(buatDocx([], "application/vnd.openxmlformats-officedocument.wordprocessingml.template.main+xml")),
      false,
    );
  });

  it("menolak vbaProject.bin, ActiveX, dan objek tertanam walau tipe utamanya biasa", () => {
    for (const nama of ["word/vbaProject.bin", "word/vbaData.xml", "word/activeX/activeX1.xml", "word/embeddings/oleObject1.bin", "customUI/customUI.xml"]) {
      assert.equal(periksaDocx(buatDocx([{ nama, isi: "x" }])), false, nama);
    }
  });

  it("menolak xlsx, pptx, dan ZIP biasa", () => {
    const xlsx = buatZip([
      { nama: "[Content_Types].xml", isi: contentTypes("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml") },
      { nama: "xl/workbook.xml", isi: "<workbook/>" },
    ]);
    assert.equal(periksaDocx(xlsx), false);
    assert.equal(periksaDocx(buatZip([{ nama: "a.txt", isi: "halo" }])), false);
  });

  it("menolak tanpa [Content_Types].xml atau tanpa word/document.xml", () => {
    assert.equal(periksaDocx(buatZip([{ nama: "word/document.xml", isi: "<w:document/>" }])), false);
    assert.equal(periksaDocx(buatZip([{ nama: "[Content_Types].xml", isi: contentTypes() }])), false);
  });

  it("menolak entri ganda, jalur berbahaya, enkripsi, dan metode kompresi asing", () => {
    assert.equal(periksaDocx(buatDocx([{ nama: "word/document.xml", isi: "<lain/>" }])), false);
    assert.equal(periksaDocx(buatDocx([{ nama: "../luar.txt", isi: "x" }])), false);
    assert.equal(periksaDocx(buatDocx([{ nama: "/abs.txt", isi: "x" }])), false);
    assert.equal(periksaDocx(buatDocx([{ nama: "word/rahasia.xml", isi: "x", terenkripsi: true }])), false);
  });

  it("menolak ZIP terpotong, bersampah, atau berisi data setelah EOCD", () => {
    const sah = buatDocx();
    assert.equal(periksaDocx(sah.subarray(0, sah.length - 10)), false);
    assert.equal(periksaDocx(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0, 0, 0, 0])), false);
    assert.equal(periksaDocx(buatZip([{ nama: "[Content_Types].xml", isi: contentTypes() }, { nama: "word/document.xml", isi: "x" }], { sisipanSetelahEocd: true })), false);
  });

  it("menolak [Content_Types].xml yang mengembang melebihi batas", () => {
    const besar = `<Types>${"x".repeat(2 * 1024 * 1024)}</Types>`;
    assert.equal(periksaDocx(buatZip([{ nama: "[Content_Types].xml", isi: besar }, { nama: "word/document.xml", isi: "x" }])), false);
  });
});

describe("validasiLampiran dengan DOCX", () => {
  it("menerima DOCX sah dan menyimpan ekstensi .docx", () => {
    const hasil = validasiLampiran([{ nama: "usulan.docx", isi: buatDocx() as Uint8Array<ArrayBuffer> }], periksaDocx);
    assert.equal(hasil.ok, true);
    if (hasil.ok) {
      assert.equal(hasil.value[0]?.mimeType, MIME_DOCX);
      assert.equal(hasil.value[0]?.namaTampil, "usulan.docx");
    }
  });

  it("gagal tertutup tanpa pemeriksa dan menolak .docm yang diberi ekstensi .docx", () => {
    const docx = buatDocx() as Uint8Array<ArrayBuffer>;
    assert.equal(validasiLampiran([{ nama: "a.docx", isi: docx }]).ok, false);
    const docm = buatDocx([], "application/vnd.ms-word.document.macroEnabled.main+xml") as Uint8Array<ArrayBuffer>;
    const hasil = validasiLampiran([{ nama: "a.docx", isi: docm }], periksaDocx);
    assert.equal(hasil.ok, false);
    if (!hasil.ok) assert.equal(hasil.error.alasan, "LAMPIRAN_TIPE_TIDAK_DIIZINKAN");
  });
});
