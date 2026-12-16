export type LaciTiket = "KONSULTASI" | "PERMINTAAN";
export type JenisPermintaan = "PERUBAHAN_DATA" | "SALINAN_SK" | "PERMINTAAN_SK" | "SURAT_TUGAS"; // R3: | "NOMOR_SK"
export type KategoriPerubahanData = "PRESENSI" | "DATA_KEPEGAWAIAN";
export type StatusTiket =
  | "TERBUKA"
  | "DIPROSES"
  | "SELESAI"
  | "DIKABULKAN"
  | "DITOLAK"
  | "DITERUSKAN"
  | "DIBATALKAN";
export type AktorTiket = "PEMILIK" | "PENJAWAB";
export type AlasanTransisiDitolak =
  | "TIKET_DITUTUP"
  | "TIDAK_TERDAFTAR"
  | "AKTOR"
  | "CATATAN_WAJIB"
  | "LAMPIRAN_PETUGAS_WAJIB";

export const STATUS_AKHIR: ReadonlySet<StatusTiket> = new Set<StatusTiket>([
  "SELESAI",
  "DIKABULKAN",
  "DITOLAK",
  "DITERUSKAN",
  "DIBATALKAN",
]);

/** Status terbuka: dapat dibalas, ada di tab Terbuka, dan masih punya transisi keluar. */
export const STATUS_AKTIF: ReadonlyArray<StatusTiket> = ["TERBUKA", "DIPROSES"];

interface BarisTransisi {
  laci: LaciTiket;
  jenis: JenisPermintaan | null;
  dari: ReadonlyArray<StatusTiket>;
  ke: StatusTiket;
  aktor: AktorTiket;
  catatanWajib: boolean;
  /** SALINAN_SK dan PERMINTAAN_SK: dikabulkan bila petugas sudah melampirkan berkasnya (spec lampiran §8). */
  lampiranPetugasWajib?: true;
}

const DARI_TERBUKA: ReadonlyArray<StatusTiket> = ["TERBUKA"];

/** Spec §9.1 dan surat tugas §4. Status akhir tidak punya transisi keluar; tidak ada jalan kembali ke TERBUKA. */
export const TRANSISI_TIKET: ReadonlyArray<BarisTransisi> = [
  { laci: "KONSULTASI", jenis: null, dari: DARI_TERBUKA, ke: "SELESAI", aktor: "PENJAWAB", catatanWajib: false },
  { laci: "PERMINTAAN", jenis: "PERUBAHAN_DATA", dari: DARI_TERBUKA, ke: "DIPROSES", aktor: "PENJAWAB", catatanWajib: false },
  // D27: catatan = di mana perubahan dilakukan. D26: catatan = ke siapa dan bagaimana.
  { laci: "PERMINTAAN", jenis: "PERUBAHAN_DATA", dari: STATUS_AKTIF, ke: "DIKABULKAN", aktor: "PENJAWAB", catatanWajib: true },
  { laci: "PERMINTAAN", jenis: "PERUBAHAN_DATA", dari: STATUS_AKTIF, ke: "DITERUSKAN", aktor: "PENJAWAB", catatanWajib: true },
  { laci: "PERMINTAAN", jenis: "PERUBAHAN_DATA", dari: STATUS_AKTIF, ke: "DITOLAK", aktor: "PENJAWAB", catatanWajib: true },
  // Kontrak §6: pemilik membatalkan hanya selagi menunggu, sebelum diproses.
  { laci: "PERMINTAAN", jenis: "PERUBAHAN_DATA", dari: DARI_TERBUKA, ke: "DIBATALKAN", aktor: "PEMILIK", catatanWajib: false },
  { laci: "PERMINTAAN", jenis: "SALINAN_SK", dari: DARI_TERBUKA, ke: "DIPROSES", aktor: "PENJAWAB", catatanWajib: false },
  {
    laci: "PERMINTAAN",
    jenis: "SALINAN_SK",
    dari: STATUS_AKTIF,
    ke: "DIKABULKAN",
    aktor: "PENJAWAB",
    catatanWajib: false,
    lampiranPetugasWajib: true,
  },
  { laci: "PERMINTAAN", jenis: "SALINAN_SK", dari: STATUS_AKTIF, ke: "DITOLAK", aktor: "PENJAWAB", catatanWajib: true },
  { laci: "PERMINTAAN", jenis: "SALINAN_SK", dari: DARI_TERBUKA, ke: "DIBATALKAN", aktor: "PEMILIK", catatanWajib: false },
  { laci: "PERMINTAAN", jenis: "PERMINTAAN_SK", dari: DARI_TERBUKA, ke: "DIPROSES", aktor: "PENJAWAB", catatanWajib: false },
  {
    laci: "PERMINTAAN",
    jenis: "PERMINTAAN_SK",
    dari: STATUS_AKTIF,
    ke: "DIKABULKAN",
    aktor: "PENJAWAB",
    catatanWajib: false,
    lampiranPetugasWajib: true,
  },
  { laci: "PERMINTAAN", jenis: "PERMINTAAN_SK", dari: STATUS_AKTIF, ke: "DITOLAK", aktor: "PENJAWAB", catatanWajib: true },
  { laci: "PERMINTAAN", jenis: "PERMINTAAN_SK", dari: DARI_TERBUKA, ke: "DIBATALKAN", aktor: "PEMILIK", catatanWajib: false },
  // Surat tugas §4: tanpa baris DIKABULKAN, hanya unggah naskah final yang boleh mengabulkan.
  { laci: "PERMINTAAN", jenis: "SURAT_TUGAS", dari: DARI_TERBUKA, ke: "DIPROSES", aktor: "PENJAWAB", catatanWajib: false },
  { laci: "PERMINTAAN", jenis: "SURAT_TUGAS", dari: STATUS_AKTIF, ke: "DITOLAK", aktor: "PENJAWAB", catatanWajib: true },
  { laci: "PERMINTAAN", jenis: "SURAT_TUGAS", dari: DARI_TERBUKA, ke: "DIBATALKAN", aktor: "PEMILIK", catatanWajib: false },
];

function cariBaris(laci: LaciTiket, jenis: JenisPermintaan | null, ke: StatusTiket) {
  return TRANSISI_TIKET.find((b) => b.laci === laci && b.jenis === jenis && b.ke === ke);
}

export interface MasukanTransisi {
  laci: LaciTiket;
  jenis: JenisPermintaan | null;
  dari: StatusTiket;
  ke: StatusTiket;
  aktor: AktorTiket | null;
  catatan?: string | null;
  /** Ada entri berlampiran dari selain pemilik. Hanya diperiksa bila barisnya mensyaratkan. */
  adaLampiranPetugas?: boolean;
}

/** Urutan pemeriksaan spec §9.1. Tanpa parameter peran: SUPER_ADMIN tidak punya bypass. */
export function periksaTransisiTiket(
  masukan: MasukanTransisi,
): AlasanTransisiDitolak | null {
  if (STATUS_AKHIR.has(masukan.dari)) return "TIKET_DITUTUP";
  const baris = cariBaris(masukan.laci, masukan.jenis, masukan.ke);
  if (!baris || !baris.dari.includes(masukan.dari)) return "TIDAK_TERDAFTAR";
  if (baris.aktor !== masukan.aktor) return "AKTOR";
  if (baris.catatanWajib && !masukan.catatan?.trim()) return "CATATAN_WAJIB";
  if (baris.lampiranPetugasWajib && !masukan.adaLampiranPetugas) {
    return "LAMPIRAN_PETUGAS_WAJIB";
  }
  return null;
}

export function transisiTersedia(
  laci: LaciTiket,
  jenis: JenisPermintaan | null,
  status: StatusTiket,
  aktor: AktorTiket | null,
): StatusTiket[] {
  if (STATUS_AKHIR.has(status)) return [];
  return TRANSISI_TIKET.filter(
    (b) => b.laci === laci && b.jenis === jenis && b.aktor === aktor && b.dari.includes(status),
  ).map((b) => b.ke);
}

/** Untuk form: apakah kolom catatan wajib diisi pada transisi ini. */
export function catatanWajib(
  laci: LaciTiket,
  jenis: JenisPermintaan | null,
  ke: StatusTiket,
): boolean {
  return cariBaris(laci, jenis, ke)?.catatanWajib ?? false;
}

/** Use case hanya memuat utas bila transisi ini mensyaratkan lampiran petugas. */
export function wajibLampiranPetugas(
  laci: LaciTiket,
  jenis: JenisPermintaan | null,
  ke: StatusTiket,
): boolean {
  return cariBaris(laci, jenis, ke)?.lampiranPetugasWajib ?? false;
}

export function bolehMembalasTiket(status: StatusTiket): boolean {
  return !STATUS_AKHIR.has(status);
}
