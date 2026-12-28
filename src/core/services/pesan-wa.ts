import type { StatusTiket } from "@/core/services/tiket-transisi";

export type StatusPesanWa = "MENUNGGU" | "DITERIMA" | "TERKIRIM" | "GAGAL" | "KEDALUWARSA" | "DIGANTI";
export type StatusGateway = "QUEUED" | "SENT" | "FAILED" | "EXPIRED";
export type HasilPesanWa = Extract<StatusPesanWa, "TERKIRIM" | "GAGAL" | "KEDALUWARSA">;

export const DARI_GATEWAY: Record<StatusGateway, Exclude<StatusPesanWa, "MENUNGGU" | "DIGANTI">> = {
  QUEUED: "DITERIMA",
  SENT: "TERKIRIM",
  FAILED: "GAGAL",
  EXPIRED: "KEDALUWARSA",
};

/** Setelah ini pengiriman dinyatakan gagal; jeda berlipat memberi sekitar dua jam. */
export const PERCOBAAN_MAKS = 8;

/** Kabar yang lebih tua dari ini tidak dikirim, mis. setelah fitur lama dimatikan. */
export const UMUR_MAKS_MS = 24 * 60 * 60_000;

/** new-reminder memutuskan hasil dalam belasan menit; lewat dari ini callback dianggap hilang. */
export const BATAS_KABAR_MS = 60 * 60_000;

/** 1, 2, 4, … menit, paling lama satu jam. `percobaan` dihitung sebelum percobaan ini. */
export function cobaLagiSetelah(percobaan: number, sekarang: Date): Date {
  return new Date(sekarang.getTime() + Math.min(2 ** percobaan, 60) * 60_000);
}

/** Teks bebas dari luar bisa memuat nomor telepon, jadi hanya kode yang disimpan. */
export function kodeAlasan(galat: unknown): string {
  return typeof galat === "string" && /^[a-z][a-z0-9_]{0,59}$/.test(galat) ? galat : "galat_lain";
}

const STATUS: Record<StatusTiket, string> = {
  TERBUKA: "Terbuka",
  DIPROSES: "Diproses",
  SELESAI: "Selesai",
  DIKABULKAN: "Dikabulkan",
  DITOLAK: "Ditolak",
  DITERUSKAN: "Diteruskan",
  DIBATALKAN: "Dibatalkan",
};

/** Hanya nomor pendek dan status: judul, isi, nama, dan NIP tidak boleh keluar dari Menara. */
export function susunPesanTiket(tiketId: string, statusTiket: StatusTiket | null): string {
  const kode = `#${tiketId.slice(0, 8)}`;
  const kabar = statusTiket
    ? `Status tiket layanan ${kode}: ${STATUS[statusTiket]}.`
    : `Tiket layanan ${kode} sudah dibalas petugas.`;
  return `${kabar} Silakan buka Menara untuk melihatnya.`;
}
