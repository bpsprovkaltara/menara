/**
 * Presenter layanan kepegawaian (spec §11): label, variant, dan teks layar.
 * Murni, tanpa Prisma; dipakai Server dan Client Component.
 */

import type { AlasanGerbangTertutup } from "@/core/use-cases/layanan/KapasitasLayanan";
import type { PeranSaya } from "@/core/use-cases/layanan/muat-tiket-berizin";
import type { LaciTiket, StatusTiket } from "@/core/services/tiket-transisi";

export const LACI_LABEL: Record<LaciTiket, string> = {
  KONSULTASI: "Konsultasi",
};

export function statusTiketLabel(status: StatusTiket): string {
  return status === "TERBUKA" ? "Terbuka" : "Selesai";
}

/** Subset `VariantKey` StatusBadge (tests memeriksa kecocokannya). */
export function statusTiketVariant(status: StatusTiket): "pending" | "approved" {
  return status === "TERBUKA" ? "pending" : "approved";
}

/** Siapa yang ditunggu, dilihat dari kursi pembaca. */
export function labelMenunggu(
  t: { status: StatusTiket; menungguPetugasSejak: Date | null },
  peranSaya: PeranSaya,
): string {
  if (t.status !== "TERBUKA") return "Ditutup";
  if (t.menungguPetugasSejak) {
    return peranSaya === "PENJAWAB" ? "Menunggu Anda" : "Menunggu petugas";
  }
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
  KEPALA_SUBBAGIAN_KOSONG:
    "Kepala Subbagian Umum di satuan kerja Anda belum ditetapkan, sehingga belum ada petugas yang dapat menjawab.",
  JABATAN_KEPALA_SUBBAGIAN_TIDAK_TERDATA:
    "Jabatan Kepala Subbagian Umum di satuan kerja Anda belum terdata, sehingga belum ada petugas yang dapat menjawab.",
  TIM_SDM_KOSONG:
    "Tim SDM BPS Provinsi belum memiliki anggota, sehingga belum ada petugas yang dapat menjawab.",
  SATKER_TIDAK_TERDATA:
    "Data satuan kerja Anda belum lengkap, sehingga layanan belum dapat dibuka.",
};

export const TEKS_HUBUNGI_ADMIN = "Hubungi admin kepegawaian untuk melengkapinya.";

export const TEKS_CUTI =
  "Cuti diajukan di SIPECUT; ajukan konsultasi bila butuh bantuan memakai SIPECUT.";

export const TEKS_KIRIM_PROVINSI =
  "Tiket dikirim langsung ke ADMIN BPS Provinsi. Petugas satuan kerja Anda tidak dapat membacanya.";

export const TEKS_JANGAN_NIP =
  "Jangan menulis NIP atau data pribadi pegawai lain di uraian.";

export const TEKS_GERBANG_KOSONG =
  "Petugas satuan kerja sedang kosong; balasan akan dijawab setelah petugas ditetapkan.";

export const TEKS_TIKET_DITUTUP =
  "Tiket ini sudah ditutup. Ajukan tiket baru untuk urusan lanjutan.";

export const TEKS_TANPA_PEGAWAI = "Akun ini tidak tertaut data pegawai.";

export function tabLayanan(k: { bolehAntrean: boolean }): Array<{ href: string; label: string }> {
  const tabs = [{ href: "/layanan", label: "Tiket Saya" }];
  if (k.bolehAntrean) tabs.push({ href: "/layanan/antrean", label: "Antrean" });
  return tabs;
}

/**
 * Detail tiket (/layanan/[id]) dibuka dari Tiket Saya atau Antrean; tautan di
 * Antrean membawa `?dari=antrean` agar tab Antrean tetap menyala. Hanya
 * presentasi: otorisasi tiket tetap di use case.
 */
export function pathTabLayanan(pathname: string, dari: string | null): string {
  return dari === "antrean" && /^\/layanan\/(?!antrean(?:\/|$)|baru(?:\/|$))[^/]+$/.test(pathname)
    ? "/layanan/antrean"
    : pathname;
}
