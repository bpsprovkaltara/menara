/**
 * Membangun templat DOCX surat tugas (spec surat tugas §9):
 *   bun scripts/build-surat-tugas-template.ts
 *
 * Templat disusun dari XML di sini supaya dapat ditinjau sebagai kode. Berkas hasilnya
 * (src/infrastructure/naskah/templates/surat-tugas.docx) dapat dibuka dan disunting di Word;
 * ganti berkas itu dengan hasil suntingan Word selama tag `{…}` tetap utuh dalam satu run.
 * Hanya tag nilai dan tag bagian (`{#…}`, `{/…}`); tidak ada tag mentah `{@…}`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import PizZip from "pizzip";

const LOGO = "src/infrastructure/naskah/templates/logo-bps.png";
const KELUARAN = "src/infrastructure/naskah/templates/surat-tugas.docx";
const FONT = "Bookman Old Style";
const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
  'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
  'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

interface OpsiParagraf {
  jc?: "left" | "center" | "both";
  bold?: boolean;
  ind?: { left?: number; hanging?: number };
  setelah?: number;
  jedaHalaman?: boolean;
  keepNext?: boolean;
  /** Ukuran huruf kecil untuk paragraf pemisah. */
  sz?: number;
}

const run = (teks: string, bold = false, sz?: number) =>
  `<w:r><w:rPr>${bold ? "<w:b/>" : ""}${sz ? `<w:sz w:val="${sz}"/>` : ""}</w:rPr>` +
  `<w:t xml:space="preserve">${teks}</w:t></w:r>`;

const tab = '<w:r><w:tab/></w:r>';

function p(isi: string, o: OpsiParagraf = {}): string {
  const ppr =
    (o.keepNext ? "<w:keepNext/>" : "") +
    (o.jedaHalaman ? "<w:pageBreakBefore/>" : "") +
    `<w:spacing w:before="0" w:after="${o.setelah ?? 0}"/>` +
    (o.ind
      ? `<w:ind w:left="${o.ind.left ?? 0}"${o.ind.hanging ? ` w:hanging="${o.ind.hanging}"` : ""}/>`
      : "") +
    (o.jc ? `<w:jc w:val="${o.jc}"/>` : "");
  return `<w:p><w:pPr>${ppr}</w:pPr>${isi}</w:p>`;
}

const teksP = (teks: string, o: OpsiParagraf = {}) => p(run(teks, o.bold, o.sz), o);
const pemisah = (sz = 12) => p(run("", false, sz), { sz });

// Lebar teks: 12240 − 2 × 1417 = 9406 dxa.
const KOLOM = [1980, 280, 7146];

function sel(lebar: number, isi: string, opsi: { batas?: boolean } = {}): string {
  const batas = opsi.batas
    ? '<w:tcBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/>' +
      '<w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/></w:tcBorders>'
    : "";
  return `<w:tc><w:tcPr><w:tcW w:w="${lebar}" w:type="dxa"/>${batas}</w:tcPr>${isi}</w:tc>`;
}

function tabel(kolom: number[], baris: string, opsi: { batas?: boolean } = {}): string {
  const margin = opsi.batas ? 70 : 0;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="${kolom.reduce((a, b) => a + b, 0)}" w:type="dxa"/>` +
    `<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${margin}" w:type="dxa"/>` +
    `<w:right w:w="${margin}" w:type="dxa"/></w:tblCellMar></w:tblPr>` +
    `<w:tblGrid>${kolom.map((k) => `<w:gridCol w:w="${k}"/>`).join("")}</w:tblGrid>${baris}</w:tbl>`
  );
}

/** Baris "Label : isi" tanpa garis; `isi` adalah paragraf-paragraf sel kanan. */
const barisIsi = (label: string, isi: string) =>
  `<w:tr><w:trPr><w:cantSplit/></w:trPr>${sel(KOLOM[0]!, teksP(label))}${sel(KOLOM[1]!, teksP(":"))}` +
  `${sel(KOLOM[2]!, isi + pemisah())}</w:tr>`;

const logo =
  '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="1051560" cy="845820"/>' +
  '<wp:docPr id="1" name="Logo BPS" descr="Logo BPS"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
  '<pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
  '<pic:blipFill><a:blip r:embed="rIdLogo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
  '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1051560" cy="845820"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
  "</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>";

const TTD = { left: 5103 };

const badan =
  p(logo, { jc: "center" }) +
  teksP("{kop1}", { jc: "center", bold: true }) +
  teksP("{kop2}", { jc: "center", bold: true }) +
  pemisah(8) +
  teksP("SURAT TUGAS", { jc: "center", bold: true }) +
  teksP("NOMOR : {nomor}", { jc: "center", bold: true }) +
  pemisah() +
  tabel(
    KOLOM,
    barisIsi("Menimbang", teksP("{menimbang}", { jc: "both" })) +
      barisIsi(
        "Mengingat",
        teksP("{#mengingat}") +
          p(run("{no}.") + tab + run("{teks}"), { jc: "both", ind: { left: 360, hanging: 360 }, setelah: 40 }) +
          teksP("{/mengingat}"),
      ),
  ) +
  teksP("Memberi Tugas", { jc: "center", bold: true, setelah: 120 }) +
  tabel(
    KOLOM,
    barisIsi("Kepada", teksP("{#kepada}") + teksP("{teks}", { setelah: 120 }) + teksP("{/kepada}")) +
      barisIsi("Untuk", teksP("{untuk}", { jc: "both" })),
  ) +
  teksP("{tempatTanggal}", { ind: TTD, keepNext: true }) +
  teksP("{jabatanTtd1}", { ind: TTD, keepNext: true }) +
  teksP("{jabatanTtd2}", { ind: TTD, keepNext: true }) +
  pemisah(22) +
  pemisah(22) +
  pemisah(22) +
  teksP("{penandatangan}", { ind: TTD });

const KOLOM_LAMPIRAN = [600, 2300, 1900, 2100, 2506];
const selLampiran = (i: number, teks: string, o: OpsiParagraf = {}) =>
  sel(KOLOM_LAMPIRAN[i]!, p(run(teks, o.bold, 20), o), { batas: true });

const lampiran =
  teksP("{#terlampir}") +
  teksP("LAMPIRAN SURAT TUGAS", { jedaHalaman: true, bold: true, setelah: 60 }) +
  teksP("NOMOR : {nomor}", { bold: true, setelah: 200 }) +
  tabel(
    KOLOM_LAMPIRAN,
    `<w:tr><w:trPr><w:tblHeader/></w:trPr>${["No", "Nama", "NIP/SOBAT ID", "Pangkat/Gol.", "Jabatan/Posisi"]
      .map((h, i) => selLampiran(i, h, { bold: true, jc: "center" }))
      .join("")}</w:tr>` +
      `<w:tr><w:trPr><w:cantSplit/></w:trPr>${selLampiran(0, "{#lampiran}{no}", { jc: "center" })}` +
      `${selLampiran(1, "{nama}")}${selLampiran(2, "{nomorInduk}")}${selLampiran(3, "{pangkat}")}` +
      `${selLampiran(4, "{jabatan}{/lampiran}")}</w:tr>`,
    { batas: true },
  ) +
  teksP("{/terlampir}") + pemisah(2);

const dokumen =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>` +
  badan +
  lampiran +
  // Ukuran Folio/F4 (8,5 × 14 in), seperti surat contoh.
  '<w:sectPr><w:pgSz w:w="12240" w:h="20160"/><w:pgMar w:top="650" w:right="1417" w:bottom="720" w:left="1417" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>' +
  "</w:body></w:document>";

const gaya =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr>` +
  `<w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:cs="${FONT}"/><w:sz w:val="22"/><w:szCs w:val="22"/>` +
  '<w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';

const zip = new PizZip();
zip.file(
  "[Content_Types].xml",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
);
zip.file(
  "_rels/.rels",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
);
zip.file(
  "word/_rels/document.xml.rels",
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/></Relationships>',
);
zip.file("word/document.xml", dokumen);
zip.file("word/styles.xml", gaya);
zip.file("word/media/logo.png", readFileSync(LOGO));

writeFileSync(KELUARAN, zip.generate({ type: "nodebuffer", compression: "DEFLATE" }));
console.log(`Templat ditulis: ${KELUARAN}`);
