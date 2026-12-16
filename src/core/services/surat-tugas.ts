/**
 * Modul: Core: surat-tugas.ts
 * Tanggung jawab: Aturan murni permintaan surat tugas (spec surat tugas §5–§6),
 * dipakai use case, schema Zod, dan form. Tanggal selalu `YYYY-MM-DD`.
 */

export const BATAS_SURAT_TUGAS = {
  kegiatanMaks: 300,
  lokasiMaks: 300,
  untukMaks: 2000,
  rujukanPengirimMaks: 300,
  rujukanNomorMaks: 150,
  penerimaMaks: 100,
  namaMaks: 200,
  jabatanMaks: 300,
  nomorIndukMaks: 30,
  golonganMaks: 10,
  judulMaks: 150,
  menimbangMaks: 2000,
  mengingatButirMaks: 20,
  mengingatTeksMaks: 500,
  nomorMaks: 100,
} as const;

/**
 * Disalin ke tiap permintaan saat dibuat, sehingga perubahan di sini tidak
 * mengubah tiket yang sudah ada (spec §5).
 * shortcut: redaksi DRAF, bukan salinan contoh surat pemilik produk; ganti
 * dengan redaksi resmi (termasuk soal Perka 3/2026, spec §13) sebelum rilis.
 */
export const MENIMBANG_BAWAAN =
  "bahwa untuk kelancaran pelaksanaan kegiatan, dipandang perlu menugaskan pegawai/mitra yang namanya tercantum dalam surat tugas ini";
export const MENGINGAT_BAWAAN: readonly string[] = [
  "Peraturan Badan Pusat Statistik Nomor 2 Tahun 2025 tentang Organisasi dan Tata Kerja Badan Pusat Statistik",
];

export const TEKS_SURAT_TUGAS_DIAJUKAN = "Permintaan surat tugas diajukan.";
export const TEKS_SURAT_TUGAS_DIPERBARUI = "Data surat tugas diperbarui";
export const TEKS_NASKAH_DIBUKA = "Naskah dibuka kembali untuk perbaikan";
export const TEKS_NASKAH_FINAL = "Naskah final yang sudah ditandatangani terlampir.";
export const teksNaskahSiap = (nomor: string) => `Naskah siap ditandatangani. Nomor: ${nomor}.`;

export const SEBUTAN_PENANDATANGAN = ["Plh.", "Plt."] as const;
export type SebutanPenandatangan = (typeof SEBUTAN_PENANDATANGAN)[number];

export type PenerimaMasukan =
  | { jenis: "PEGAWAI"; pegawaiId: string }
  | { jenis: "MITRA"; nama: string; posisi: string; sobatId: string | null };

export interface BidangSuratTugas {
  kegiatan: string;
  lokasi: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  untuk: string;
  rujukanPengirim: string | null;
  rujukanNomor: string | null;
  rujukanTanggal: string | null;
}

/** Yang dikirim pemohon. Data pegawai tidak diterima dari klien: hanya id. */
export interface IsianSuratTugas extends BidangSuratTugas {
  penerima: readonly PenerimaMasukan[];
}

/** Satu orang yang ditugaskan, urutan array = urutan di surat. */
export interface PenerimaSuratTugas {
  jenis: "PEGAWAI" | "MITRA";
  pegawaiId: string | null;
  nama: string;
  /** NIP (pegawai) atau SOBAT ID (mitra). */
  nomorInduk: string | null;
  golongan: string | null;
  /** Pegawai: jabatan + unit; mitra: posisi. */
  jabatan: string;
}

/** Data yang boleh diubah pemohon. */
export interface SuratTugasDiubah extends BidangSuratTugas {
  penerima: PenerimaSuratTugas[];
}

export interface SuratTugasRow extends SuratTugasDiubah {
  menimbang: string;
  mengingat: string[];
}

/** Yang disunting petugas selagi DIPROSES dan belum dikunci (spec §8.2). */
export interface IsianPetugas extends IsianSuratTugas {
  menimbang: string;
  mengingat: string[];
  nomor: string | null;
  tanggalSurat: string | null;
  /** Null = kepala satker tiket. */
  penandatanganPegawaiId: string | null;
  /** Null bila penandatangan kepala satker; "Plh."/"Plt." bila pegawai lain. */
  penandatanganSebutan: SebutanPenandatangan | null;
}

export interface BidangPetugas {
  menimbang: string;
  mengingat: string[];
  nomor: string | null;
  tanggalSurat: string | null;
  penandatanganPegawaiId: string | null;
  penandatanganSebutan: SebutanPenandatangan | null;
}

/** Data surat tugas dengan sisi petugas, sebagaimana dimuat dari penyimpanan. */
export interface SuratTugasTermuat extends SuratTugasRow, BidangPetugas {
  /** Nama saat dikunci; null selama belum dikunci. */
  penandatanganNama: string | null;
  /** Terisi = Siap ditandatangani. */
  siapTtdPada: Date | null;
}

export function judulSuratTugas(kegiatan: string): string {
  // Per code point: `slice` biasa dapat membelah emoji.
  return Array.from(`Surat tugas: ${kegiatan}`).slice(0, BATAS_SURAT_TUGAS.judulMaks).join("");
}

const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export function rentangTanggal(mulai: string, selesai: string): string {
  const [t1, b1, h1] = mulai.split("-").map(Number);
  const [t2, b2, h2] = selesai.split("-").map(Number);
  const akhir = `${h2} ${BULAN[b2 - 1]} ${t2}`;
  if (mulai === selesai) return akhir;
  if (t1 !== t2) return `${h1} ${BULAN[b1 - 1]} ${t1} – ${akhir}`;
  if (b1 !== b2) return `${h1} ${BULAN[b1 - 1]} – ${akhir}`;
  return `${h1}–${akhir}`;
}

/** Isian awal "Untuk"; kosong selama bahannya belum lengkap. */
export function untukBawaan(kegiatan: string, lokasi: string, mulai: string, selesai: string): string {
  if (!kegiatan.trim() || !lokasi.trim() || !mulai || !selesai || selesai < mulai) return "";
  return `Sebagai peserta ${kegiatan.trim()} yang diselenggarakan di ${lokasi.trim()} tanggal ${rentangTanggal(mulai, selesai)}`;
}

export interface GalatSuratTugas {
  bidang: keyof IsianSuratTugas;
  pesan: string;
}

/** Aturan lintas bidang (spec §5–§6). Batas panjang dan wajib isi ada di schema. */
export function periksaSuratTugas(isian: IsianSuratTugas): GalatSuratTugas | null {
  if (isian.tanggalSelesai < isian.tanggalMulai) {
    return { bidang: "tanggalSelesai", pesan: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  }
  const rujukan = [isian.rujukanPengirim, isian.rujukanNomor, isian.rujukanTanggal].filter(Boolean);
  if (rujukan.length !== 0 && rujukan.length !== 3) {
    return { bidang: "rujukanPengirim", pesan: "Rujukan diisi lengkap (pengirim, nomor, tanggal) atau dikosongkan semua." };
  }
  const jumlah = isian.penerima.length;
  if (jumlah < 1 || jumlah > BATAS_SURAT_TUGAS.penerimaMaks) {
    return { bidang: "penerima", pesan: `Cantumkan 1–${BATAS_SURAT_TUGAS.penerimaMaks} orang yang ditugaskan.` };
  }
  const kunci = isian.penerima.flatMap((p) =>
    p.jenis === "PEGAWAI" ? [`P:${p.pegawaiId}`] : p.sobatId ? [`M:${p.sobatId}`] : [],
  );
  if (new Set(kunci).size !== kunci.length) {
    return { bidang: "penerima", pesan: "Pegawai atau SOBAT ID yang sama tercantum lebih dari sekali." };
  }
  return null;
}

export type TahapSuratTugas = "DIAJUKAN" | "DIPROSES" | "SIAP_TTD" | "SELESAI" | "DITOLAK" | "DIBATALKAN";

/** Tahap dari status dan waktu kunci (spec surat tugas §3); tidak ada yang disimpan terpisah. */
export function tahapSuratTugas(status: string, siapTtdPada: Date | null): TahapSuratTugas {
  switch (status) {
    case "DIPROSES":
      return siapTtdPada ? "SIAP_TTD" : "DIPROSES";
    case "DIKABULKAN":
      return "SELESAI";
    case "DITOLAK":
    case "DIBATALKAN":
      return status;
    default:
      return "DIAJUKAN";
  }
}
