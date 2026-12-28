import type { StatusGateway } from "@/core/services/pesan-wa";

export interface NotifikasiKeluar {
  menaraPegawaiId: string;
  pesan: string;
  topik: string;
  idempotencyKey: string;
}

export type HasilKirimNotifikasi =
  | { jenis: "DITERIMA"; notifikasiId: string; status: StatusGateway; alasan: string | null }
  /** Permintaan ini tidak akan pernah diterima, mis. pegawai tanpa nomor. */
  | { jenis: "DITOLAK"; alasan: string }
  | { jenis: "COBA_LAGI"; alasan: string };

export interface IPengirimNotifikasi {
  kirim(notifikasi: NotifikasiKeluar): Promise<HasilKirimNotifikasi>;
}
