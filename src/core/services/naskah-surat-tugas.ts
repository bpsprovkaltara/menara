/**
 * Modul: Core: naskah-surat-tugas.ts
 * Tanggung jawab: Menyusun `DataSuratTugas`, isi surat yang dicetak (spec surat
 * tugas §9), dari baris tiket, satker, dan penandatangan. Fungsi murni: tata
 * letak ada di templat DOCX, bukan di sini.
 */
import { teksPangkat } from "./pangkat";
import { rentangTanggal, type PenerimaSuratTugas, type SuratTugasTermuat } from "./surat-tugas";

/** Lebih dari ini, "Kepada" memuat "terlampir" dan nama-nama pindah ke tabel lampiran. */
export const PENERIMA_MAKS_DI_BADAN = 5;
export const TEKS_TERLAMPIR = "Nama-nama sebagaimana terlampir";
const TITIK = "………………";
const MITRA = "Mitra Statistik";

export interface SatkerNaskah {
  nama: string;
  /** Kosong menghalangi pengunci; sebelum itu dicetak titik-titik. */
  kotaPenetapan: string | null;
}

/** Datar (tanpa objek bersarang): parser bawaan docxtemplater tidak menelusuri titik. */
export interface DataSuratTugas {
  kop1: string;
  kop2: string;
  nomor: string;
  menimbang: string;
  mengingat: Array<{ no: number; teks: string }>;
  terlampir: boolean;
  /** Satu entri per orang, baris dipisah "\n"; bila `terlampir`, satu entri berisi `TEKS_TERLAMPIR`. */
  kepada: Array<{ teks: string }>;
  /** Terisi hanya bila `terlampir`. */
  lampiran: Array<{ no: number; nama: string; nomorInduk: string; pangkat: string; jabatan: string }>;
  untuk: string;
  tempatTanggal: string;
  jabatanTtd1: string;
  jabatanTtd2: string;
  penandatangan: string;
}

/**
 * Kop dan jabatan penandatangan dari nama satker.
 * shortcut: mengandaikan nama satker diawali "BPS "; tambahkan kolom nama resmi di UnitKerja
 * bila ada satker yang tidak mengikutinya (spec §9).
 */
function namaResmi(nama: string): string {
  return nama.replace(/^BPS\s+/i, "").trim();
}

const akhiri = (teks: string, penutup: ";" | ".") => `${teks.trim().replace(/[;.\s]+$/, "")}${penutup}`;

function mengingatButir(s: SuratTugasTermuat): string[] {
  const butir = [...s.mengingat];
  if (s.rujukanPengirim && s.rujukanNomor && s.rujukanTanggal) {
    const tgl = rentangTanggal(s.rujukanTanggal, s.rujukanTanggal);
    butir.push(`${s.rujukanPengirim} Nomor: ${s.rujukanNomor} tanggal ${tgl}`);
  }
  return butir.map((b, i) => akhiri(b, i === butir.length - 1 ? "." : ";"));
}

function barisOrang(p: PenerimaSuratTugas): string {
  if (p.jenis === "MITRA") {
    const kedua = p.nomorInduk ? `SOBAT ID. ${p.nomorInduk} / ${MITRA}` : MITRA;
    return [p.nama, kedua, p.jabatan].join("\n");
  }
  const pangkat = teksPangkat(p.golongan);
  const kedua = [p.nomorInduk ? `NIP. ${p.nomorInduk}` : null, pangkat || null].filter(Boolean).join(" / ");
  return [p.nama, kedua, p.jabatan].filter(Boolean).join("\n");
}

/** `penandatanganNama` sudah diputuskan pemanggil: nama beku bila dikunci, selain itu nama saat ini. */
export function susunDataSuratTugas(
  surat: SuratTugasTermuat,
  satker: SatkerNaskah,
  penandatanganNama: string,
): DataSuratTugas {
  const resmi = namaResmi(satker.nama);
  const terlampir = surat.penerima.length > PENERIMA_MAKS_DI_BADAN;
  const sebutan = surat.penandatanganSebutan ? `${surat.penandatanganSebutan} ` : "";
  return {
    kop1: "BADAN PUSAT STATISTIK",
    kop2: resmi.toUpperCase(),
    nomor: surat.nomor ?? TITIK,
    menimbang: surat.menimbang,
    mengingat: mengingatButir(surat).map((teks, i) => ({ no: i + 1, teks })),
    terlampir,
    kepada: terlampir ? [{ teks: TEKS_TERLAMPIR }] : surat.penerima.map((p) => ({ teks: barisOrang(p) })),
    lampiran: terlampir
      ? surat.penerima.map((p, i) => ({
          no: i + 1,
          nama: p.nama,
          nomorInduk: p.nomorInduk ?? "-",
          pangkat: p.jenis === "MITRA" ? MITRA : teksPangkat(p.golongan) || "-",
          jabatan: p.jabatan,
        }))
      : [],
    untuk: surat.untuk,
    tempatTanggal: `${satker.kotaPenetapan ?? TITIK}, ${
      surat.tanggalSurat ? rentangTanggal(surat.tanggalSurat, surat.tanggalSurat) : TITIK
    }`,
    jabatanTtd1: `${sebutan}Kepala Badan Pusat Statistik`,
    jabatanTtd2: resmi,
    penandatangan: penandatanganNama,
  };
}
