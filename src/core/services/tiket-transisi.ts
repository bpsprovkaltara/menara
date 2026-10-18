export type LaciTiket = "KONSULTASI"; // R2: | "PERMINTAAN"
export type JenisPermintaan = never; // R2: "PERUBAHAN_DATA" | "SALINAN_SK"; R3: | "NOMOR_SK"
export type StatusTiket = "TERBUKA" | "SELESAI"; // R2: + DIKABULKAN DITOLAK DITERUSKAN DIBATALKAN
export type AktorTiket = "PEMILIK" | "PENJAWAB";
export type AlasanTransisiDitolak =
  | "TIKET_DITUTUP"
  | "TIDAK_TERDAFTAR"
  | "AKTOR"
  | "CATATAN_WAJIB";

export const STATUS_AKHIR: ReadonlySet<StatusTiket> = new Set<StatusTiket>([
  "SELESAI",
]);

interface BarisTransisi {
  laci: LaciTiket;
  jenis: JenisPermintaan | null;
  ke: StatusTiket;
  aktor: AktorTiket;
  catatanWajib: boolean;
}

/** Spec §9.1. Dari selalu TERBUKA: status akhir tidak punya transisi keluar. */
export const TRANSISI_TIKET: ReadonlyArray<BarisTransisi> = [
  { laci: "KONSULTASI", jenis: null, ke: "SELESAI", aktor: "PENJAWAB", catatanWajib: false },
];

export interface MasukanTransisi {
  laci: LaciTiket;
  jenis: JenisPermintaan | null;
  dari: StatusTiket;
  ke: StatusTiket;
  aktor: AktorTiket | null;
  catatan?: string | null;
}

/** Urutan pemeriksaan spec §9.1. Tanpa parameter peran: SUPER_ADMIN tidak punya bypass. */
export function periksaTransisiTiket(
  masukan: MasukanTransisi,
): AlasanTransisiDitolak | null {
  if (STATUS_AKHIR.has(masukan.dari)) return "TIKET_DITUTUP";
  const baris = TRANSISI_TIKET.find(
    (b) =>
      b.laci === masukan.laci && b.jenis === masukan.jenis && b.ke === masukan.ke,
  );
  if (!baris) return "TIDAK_TERDAFTAR";
  if (baris.aktor !== masukan.aktor) return "AKTOR";
  if (baris.catatanWajib && !masukan.catatan?.trim()) return "CATATAN_WAJIB";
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
    (b) => b.laci === laci && b.jenis === jenis && b.aktor === aktor,
  ).map((b) => b.ke);
}

export function bolehMembalasTiket(status: StatusTiket): boolean {
  return !STATUS_AKHIR.has(status);
}
