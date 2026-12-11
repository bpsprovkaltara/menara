/**
 * Modul: Infrastruktur layanan: parse-mitra-workbook.ts
 * Tanggung jawab: Membaca ekspor sistem manajemen mitra (.xls/.xlsx) untuk
 * pratinjau surat tugas (spec surat tugas §7). Hanya nama, posisi, dan SOBAT ID
 * yang keluar dari sini; kolom lain (alamat, telepon, email, tanggal lahir, NIK)
 * tidak pernah dibaca ke hasil. Tidak menyimpan dan tidak mencatat apa pun.
 */

import * as XLSX from "@e965/xlsx";
import { ValidationError } from "@/core/errors/domain-error";
import { mitraSchema } from "@/shared/validations/surat-tugas.validation";

export const BATAS_BARIS_MITRA = 500;

export interface MitraPratinjau {
  nama: string;
  posisi: string;
  sobatId: string | null;
}

export interface HasilPratinjauMitra {
  rows: MitraPratinjau[];
  /** Baris isian yang tidak ikut: bukan "Diterima", tak lolos aturan mitra, ganda, atau melebihi batas. */
  dilewati: number;
}

type Sel = string | number | boolean | Date | null | undefined;

const teks = (v: Sel) => String(v ?? "").replace(/\s+/g, " ").trim();
const kunci = (v: Sel) => teks(v).toLowerCase();

const KOLOM = ["nama lengkap", "posisi", "sobat id", "status seleksi"] as const;

function tidakDikenali(): ValidationError {
  return new ValidationError(
    "Kolom Nama Lengkap, Posisi, SOBAT ID, dan Status Seleksi tidak ditemukan. Pastikan berkas adalah ekspor sistem manajemen mitra.",
    { alasan: "HEADER_MITRA_TIDAK_DIKENALI" },
  );
}

/** Baris judul: baris pertama yang memuat keempat kolom; mengembalikan indeks kolomnya. */
function cariHeader(baris: Sel[][]): { indeksBaris: number; kolom: number[] } | null {
  for (let i = 0; i < baris.length; i++) {
    const sel = baris[i].map(kunci);
    const kolom = KOLOM.map((k) => sel.indexOf(k));
    if (kolom.every((k) => k >= 0)) return { indeksBaris: i, kolom };
  }
  return null;
}

export function parseMitraWorkbook(buffer: Buffer): HasilPratinjauMitra {
  let lembar: Sel[][][];
  try {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    lembar = workbook.SheetNames.map((n) =>
      XLSX.utils.sheet_to_json<Sel[]>(workbook.Sheets[n], { header: 1, defval: null, raw: true }),
    );
  } catch {
    // Pesan pustaka dibuang: bisa memuat isi berkas.
    throw new ValidationError("Berkas tidak dapat dibaca sebagai Excel.", {
      alasan: "BERKAS_TIDAK_DAPAT_DIBACA",
    });
  }

  // shortcut: lembar pertama yang memuat judul kolom; ekspor sistem mitra satu lembar.
  const sasaran = lembar
    .map((baris) => ({ baris, header: cariHeader(baris) }))
    .find((l) => l.header !== null);
  if (!sasaran?.header) throw tidakDikenali();
  const [kNama, kPosisi, kSobat, kStatus] = sasaran.header.kolom;

  const rows: MitraPratinjau[] = [];
  const terlihat = new Set<string>();
  let dilewati = 0;
  for (const baris of sasaran.baris.slice(sasaran.header.indeksBaris + 1)) {
    // Baris kosong total bukan data; tidak dihitung dilewati.
    if (baris.every((s) => teks(s) === "")) continue;
    if (kunci(baris[kStatus]) !== "diterima") {
      dilewati++;
      continue;
    }
    // Aturan yang sama dengan isian manual, agar baris terpilih tidak ditolak saat disimpan.
    const hasil = mitraSchema.safeParse({
      jenis: "MITRA",
      nama: teks(baris[kNama]),
      posisi: teks(baris[kPosisi]),
      sobatId: teks(baris[kSobat]),
    });
    if (!hasil.success) {
      dilewati++;
      continue;
    }
    const { nama, posisi, sobatId } = hasil.data;
    if ((sobatId !== null && terlihat.has(sobatId)) || rows.length >= BATAS_BARIS_MITRA) {
      dilewati++;
      continue;
    }
    if (sobatId !== null) terlihat.add(sobatId);
    rows.push({ nama, posisi, sobatId });
  }
  return { rows, dilewati };
}
