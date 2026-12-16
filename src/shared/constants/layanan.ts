/**
 * Presenter layanan kepegawaian (spec §11): label, variant, dan teks layar.
 * Murni, tanpa Prisma; dipakai Server dan Client Component.
 */

import type { AlasanGerbangTertutup } from "@/core/use-cases/layanan/KapasitasLayanan";
import type { PeranSaya } from "@/core/use-cases/layanan/muat-tiket-berizin";
import {
  STATUS_AKTIF,
  type JenisPermintaan,
  type KategoriPerubahanData,
  type LaciTiket,
  type StatusTiket,
} from "@/core/services/tiket-transisi";

export { STATUS_AKTIF };

export const LACI_LABEL: Record<LaciTiket, string> = {
  KONSULTASI: "Konsultasi",
  PERMINTAAN: "Permintaan",
};

export const JENIS_PERMINTAAN_LABEL: Record<JenisPermintaan, string> = {
  PERUBAHAN_DATA: "Perubahan data",
  SALINAN_SK: "Salinan SK",
  PERMINTAAN_SK: "Penerbitan SK",
  SURAT_TUGAS: "Surat tugas",
};

export const KATEGORI_PERUBAHAN_DATA_LABEL: Record<KategoriPerubahanData, string> = {
  PRESENSI: "Presensi",
  DATA_KEPEGAWAIAN: "Data kepegawaian",
};

export const PILIHAN_KATEGORI = (
  Object.entries(KATEGORI_PERUBAHAN_DATA_LABEL) as Array<[KategoriPerubahanData, string]>
).map(([value, label]) => ({ value, label }));

/** "Konsultasi", "Permintaan · Salinan SK", "Permintaan · Perubahan data (presensi)". */
export function labelJenisTiket(t: {
  laci: LaciTiket;
  jenisPermintaan: JenisPermintaan | null;
  kategoriPerubahanData?: KategoriPerubahanData | null;
}): string {
  if (!t.jenisPermintaan) return LACI_LABEL[t.laci];
  const kategori = t.kategoriPerubahanData
    ? ` (${KATEGORI_PERUBAHAN_DATA_LABEL[t.kategoriPerubahanData].toLowerCase()})`
    : "";
  return `${LACI_LABEL[t.laci]} · ${JENIS_PERMINTAAN_LABEL[t.jenisPermintaan]}${kategori}`;
}

const STATUS_TIKET: Record<
  StatusTiket,
  {
    label: string;
    variant: "pending" | "revised" | "approved" | "destructive" | "secondary" | "outline";
  }
> = {
  TERBUKA: { label: "Terbuka", variant: "pending" },
  DIPROSES: { label: "Diproses", variant: "revised" },
  SELESAI: { label: "Selesai", variant: "approved" },
  DIKABULKAN: { label: "Dikabulkan", variant: "approved" },
  DITOLAK: { label: "Ditolak", variant: "destructive" },
  DITERUSKAN: { label: "Diteruskan", variant: "secondary" },
  DIBATALKAN: { label: "Dibatalkan", variant: "outline" },
};

export function statusTiketLabel(status: StatusTiket): string {
  return STATUS_TIKET[status].label;
}

/** Subset `VariantKey` StatusBadge (tests memeriksa kecocokannya). */
export function statusTiketVariant(status: StatusTiket) {
  return STATUS_TIKET[status].variant;
}

/**
 * Siapa yang ditunggu, dilihat dari kursi pembaca. `null` saat petugas sedang
 * bekerja: badge "Diproses" sudah menyatakannya.
 */
export function labelMenunggu(
  t: { status: StatusTiket; menungguPetugasSejak: Date | null },
  peranSaya: PeranSaya,
): string | null {
  if (!STATUS_AKTIF.includes(t.status)) return "Ditutup";
  if (t.menungguPetugasSejak) {
    return peranSaya === "PENJAWAB" ? "Menunggu Anda" : "Menunggu petugas";
  }
  if (t.status === "DIPROSES") return null;
  return peranSaya === "PEMILIK" ? "Menunggu Anda" : "Menunggu pemilik";
}

export function kodePendek(id: string): string {
  return `#${id.slice(0, 8)}`;
}

const WITA = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Makassar",
  dateStyle: "medium",
  timeStyle: "short",
});

export function fmtWaktuWita(d: Date): string {
  return `${WITA.format(d)} WITA`;
}

export const ALASAN_GERBANG_LABEL: Record<AlasanGerbangTertutup, string> = {
  PETUGAS_KOSONG:
    "Satuan kerja Anda belum memiliki petugas layanan yang berlaku, sehingga belum ada yang dapat menjawab.",
  SATKER_TIDAK_TERDATA:
    "Data satuan kerja Anda belum lengkap, sehingga layanan belum dapat dibuka.",
};

export const TEKS_HUBUNGI_ADMIN = "Hubungi admin kepegawaian untuk melengkapinya.";

export const TEKS_PRESENSI =
  "Pengajuan resmi tetap di aplikasi presensi BPS; tiket ini agar tim Kepegawaian tahu dan dapat meneruskan.";

export const TEKS_SALINAN_SK =
  "Petugas akan melampirkan salinan SK pada tiket ini. Sebutkan nomor, tanggal, atau perihal SK bila Anda tahu.";

export const TEKS_PERMINTAAN_SK =
  "SDM menerbitkan SK baru untuk Anda dan melampirkannya pada tiket ini. Jelaskan SK apa yang dibutuhkan dan dasarnya (mis. kenaikan pangkat, mutasi, pengangkatan).";

export const TEKS_SURAT_TUGAS =
  "Untuk surat tugas yang ditandatangani kepala satuan kerja. Penugasan yang memerlukan SPD atau anggaran perjalanan tetap lewat Selindo. Lampirkan undangan bila ada.";

export const TEKS_CUTI =
  "Cuti diajukan di SIPECUT; ajukan konsultasi bila butuh bantuan memakai SIPECUT.";

export const TEKS_PEMBACA_TIKET =
  "Tiket dibaca petugas kepegawaian satuan kerja Anda; ADMIN BPS Provinsi dapat membacanya tanpa menjawab. Bila Anda sendiri petugas, tiket otomatis dikirim ke provinsi.";

export const TEKS_KIRIM_PROVINSI =
  "Tiket dikirim langsung ke ADMIN BPS Provinsi. Petugas satuan kerja Anda tidak dapat membacanya.";

export const TEKS_BANTUAN_ADMIN_PROVINSI =
  "Sebagai ADMIN provinsi, Anda menjawab tiket yang dikirim ke provinsi. Tiket satuan kerja berlabel Membaca hanya dapat Anda baca; jawabannya dari petugas satuan kerja itu. Tiket provinsi hanya terbaca selama peran aktif Anda ADMIN: bila Anda beralih peran dan tidak ada ADMIN provinsi lain, tiket itu menunggu sampai Anda kembali ke peran ADMIN.";

export const TEKS_JANGAN_NIP =
  "Jangan menulis NIP atau data pribadi pegawai lain di uraian.";

export const TEKS_GERBANG_KOSONG =
  "Petugas satuan kerja sedang kosong; balasan akan dijawab setelah petugas ditetapkan.";

export const TEKS_TIKET_DITUTUP =
  "Tiket ini sudah ditutup. Ajukan tiket baru untuk urusan lanjutan.";

export const TEKS_TANPA_PEGAWAI = "Akun ini tidak tertaut data pegawai.";

export function tabLayanan(k: {
  bolehAntrean: boolean;
  bolehKelolaPetugas?: boolean;
}): Array<{ href: string; label: string }> {
  const tabs = [{ href: "/layanan", label: "Tiket Saya" }];
  if (k.bolehAntrean) tabs.push({ href: "/layanan/antrean", label: "Antrean" });
  if (k.bolehKelolaPetugas) tabs.push({ href: "/layanan/petugas", label: "Petugas Layanan" });
  return tabs;
}

/**
 * Detail tiket (/layanan/[id]) dibuka dari Tiket Saya atau Antrean; tautan di
 * Antrean membawa `?dari=antrean` agar tab Antrean tetap menyala. Hanya
 * presentasi: otorisasi tiket tetap di use case.
 */
export function pathTabLayanan(pathname: string, dari: string | null): string {
  return dari === "antrean" && /^\/layanan\/(?!antrean(?:\/|$)|baru(?:\/|$)|petugas(?:\/|$))[^/]+$/.test(pathname)
    ? "/layanan/antrean"
    : pathname;
}

export const TEKS_BATAS_LAMPIRAN =
  "PDF, JPEG, PNG, atau DOCX tanpa makro; maks. 5 MB per berkas; paling banyak 3 berkas.";
export const TEKS_LAMPIRAN_ORANG_LAIN =
  "Jangan melampirkan dokumen pegawai lain kecuali memang diperlukan. Berkas tidak dapat dihapus setelah terkirim.";

/** Ukuran berkas untuk tampilan, misal "340 KB" atau "1,2 MB". */
export function fmtUkuran(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString("id-ID", { maximumFractionDigits: 1 })} MB`;
}
