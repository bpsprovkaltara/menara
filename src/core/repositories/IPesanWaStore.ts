import type { HasilPesanWa, StatusPesanWa } from "@/core/services/pesan-wa";
import type { StatusTiket } from "@/core/services/tiket-transisi";

export interface PesanWaDiambil {
  id: string;
  tiketId: string;
  pemilikPegawaiId: string;
  statusTiket: StatusTiket | null;
  /** Termasuk percobaan ini. */
  percobaan: number;
  createdAt: Date;
  /** Ada pesan yang lebih baru untuk tiket yang sama. */
  usang: boolean;
}

export interface PesanWaGagal {
  id: string;
  tiketId: string;
  pemilikNama: string;
  statusTiket: StatusTiket | null;
  status: StatusPesanWa;
  alasan: string | null;
  createdAt: Date;
}

export interface IPesanWaStore {
  /** Pesan MENUNGGU tertua yang jatuh tempo; percobaan berikutnya langsung dijadwalkan supaya proses lain tidak mengambilnya. */
  ambilBerikutnya(sekarang: Date): Promise<PesanWaDiambil | null>;
  simpanHasilKirim(
    id: string,
    hasil: { status: StatusPesanWa; notifikasiId?: string; alasan: string | null },
  ): Promise<void>;
  /**
   * Hasil dari callback. SENT hanya berlaku dari DITERIMA, jadi SENT yang terlambat tidak
   * menghapus kegagalan. `false` bila `notifikasiId` tidak dikenal.
   */
  catatCallback(notifikasiId: string, status: HasilPesanWa, alasan: string | null): Promise<boolean>;
  /** GAGAL, KEDALUWARSA, dan DITERIMA yang tidak berubah sejak `tanpaKabarSejak`. */
  daftarGagal(filter: { skip: number; take: number; tanpaKabarSejak: Date }): Promise<{ rows: PesanWaGagal[]; total: number }>;
}
