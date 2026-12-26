/**
 * Menyusun salinan daftar pegawai terpilih untuk ditempel ke naskah dinas
 * (undangan, surat pemanggilan) atau ke sistem BPS pusat.
 *
 * Clipboard diisi dua bentuk sekaligus:
 * - `html`: tabel (atau daftar bernomor) yang ditempel Word/Google Docs
 *   sebagai tabel/daftar sungguhan;
 * - `text`: baris dipisah tab (TSV) yang dipecah Excel/Sheets ke kolom, dan
 *   tetap terbaca di editor teks biasa.
 *
 * Murni (tanpa DOM) supaya bisa diuji langsung.
 */

/** Potret satu baris daftar pegawai yang dipilih. Hanya data yang sudah tampil di tabel. */
export interface PegawaiTerpilih {
  id: string;
  nama: string;
  nip: string;
  username: string | null;
  jabatan: string;
  satker: string;
  golongan: string;
}

export type KolomSalin = "nama" | "nip" | "username" | "jabatan" | "satker" | "golongan";

/** Urutan kanonis kolom: salinan selalu mengikuti urutan ini. */
export const KOLOM_SALIN: readonly { key: KolomSalin; label: string }[] = [
  { key: "nama", label: "Nama" },
  { key: "nip", label: "NIP" },
  { key: "username", label: "Username" },
  { key: "jabatan", label: "Jabatan" },
  { key: "satker", label: "Satker" },
  { key: "golongan", label: "Gol." },
];

export const KOLOM_SALIN_BAWAAN: KolomSalin[] = ["nama", "nip", "jabatan"];

export type BentukSalin = "tabel" | "daftar";

export interface OpsiSalin {
  kolom: readonly KolomSalin[];
  bentuk: BentukSalin;
  /** Kolom "No." (tabel) atau penomoran 1., 2., … (daftar). */
  nomor: boolean;
  /** Baris judul kolom; hanya berlaku untuk bentuk tabel. */
  judul: boolean;
}

export interface HasilSalin {
  text: string;
  html: string;
}

const KOSONG = "-";

function nilai(p: PegawaiTerpilih, kolom: KolomSalin): string {
  const v = p[kolom];
  // Tab/baris baru di dalam nilai akan memecah kolom/baris TSV.
  const bersih = (v ?? "").replace(/[\t\r\n]+/g, " ").trim();
  return bersih || KOSONG;
}

/**
 * Nilai yang diawali `=`, `+`, atau `@` dibaca spreadsheet sebagai rumus saat
 * ditempel dari teks TSV. Awali dengan apostrof agar tetap teks. `-` tidak
 * disertakan: itu penanda nilai kosong.
 */
function amanSpreadsheet(v: string): string {
  return /^[=+@]/.test(v) ? `'${v}` : v;
}

function escapeHtml(v: string): string {
  return v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const SEL = 'style="border:1px solid #000;padding:2px 6px;vertical-align:top"';

function urutkanKolom(kolom: readonly KolomSalin[]): KolomSalin[] {
  const dipilih = new Set(kolom);
  return KOLOM_SALIN.map((k) => k.key).filter((k) => dipilih.has(k));
}

function labelKolom(k: KolomSalin): string {
  return KOLOM_SALIN.find((x) => x.key === k)?.label ?? k;
}

function salinTabel(rows: readonly PegawaiTerpilih[], kolom: KolomSalin[], opsi: OpsiSalin): HasilSalin {
  const judul = [...(opsi.nomor ? ["No."] : []), ...kolom.map(labelKolom)];
  const isi = rows.map((p, i) => [
    ...(opsi.nomor ? [String(i + 1)] : []),
    ...kolom.map((k) => nilai(p, k)),
  ]);

  const barisTeks = [...(opsi.judul ? [judul] : []), ...isi].map((sel) =>
    sel.map(amanSpreadsheet).join("\t"),
  );

  const thead = opsi.judul
    ? `<thead><tr>${judul.map((j) => `<th ${SEL}>${escapeHtml(j)}</th>`).join("")}</tr></thead>`
    : "";
  const tbody = `<tbody>${isi
    .map((sel) => `<tr>${sel.map((v) => `<td ${SEL}>${escapeHtml(v)}</td>`).join("")}</tr>`)
    .join("")}</tbody>`;

  return {
    text: barisTeks.join("\n"),
    html: `<table style="border-collapse:collapse">${thead}${tbody}</table>`,
  };
}

/** Satu baris daftar: "Nama, NIP 1980…, username, …". */
function barisDaftar(p: PegawaiTerpilih, kolom: KolomSalin[]): string {
  return kolom
    .map((k) => (k === "nip" && p.nip ? `NIP ${nilai(p, k)}` : nilai(p, k)))
    .join(", ");
}

function salinDaftar(rows: readonly PegawaiTerpilih[], kolom: KolomSalin[], opsi: OpsiSalin): HasilSalin {
  const baris = rows.map((p) => barisDaftar(p, kolom));
  const text = baris.map((b, i) => (opsi.nomor ? `${i + 1}. ${b}` : b)).join("\n");
  const item = baris.map((b) => escapeHtml(b));
  const html = opsi.nomor
    ? `<ol>${item.map((b) => `<li>${b}</li>`).join("")}</ol>`
    : item.map((b) => `<p style="margin:0">${b}</p>`).join("");
  return { text, html };
}

/** Kembalikan `null` bila tidak ada baris atau tidak ada kolom yang dipilih. */
export function susunSalinan(
  rows: readonly PegawaiTerpilih[],
  opsi: OpsiSalin,
): HasilSalin | null {
  const kolom = urutkanKolom(opsi.kolom);
  if (rows.length === 0 || kolom.length === 0) return null;
  return opsi.bentuk === "daftar" ? salinDaftar(rows, kolom, opsi) : salinTabel(rows, kolom, opsi);
}
