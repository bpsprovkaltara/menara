import type {
  StatusPegawai,
  StatusPengisian,
} from "@/generated/prisma/enums";

export interface PegawaiPenempatanRow {
  id: string;
  namaLengkap: string;
  unitKerjaId: string;
  status: StatusPegawai;
  /** Id penugasan aktif (tglSelesai null) milik pegawai ini. */
  penugasanAktifIds: string[];
}

export interface FormasiPenempatanRow {
  id: string;
  satkerId: string;
  jabatanNama: string;
}

export interface PenugasanCreateData {
  pegawaiId: string;
  formasiJabatanId: string;
  statusPengisian: StatusPengisian;
  tglMulai: Date | null;
}

/** Pembacaan + penulisan di dalam satu transaksi Serializable. */
export interface IPenempatanMassalTx {
  findPegawaiUntukPenempatan(
    pegawaiIds: string[]
  ): Promise<PegawaiPenempatanRow[]>;

  findFormasiUntukPenempatan(
    formasiIds: string[]
  ): Promise<FormasiPenempatanRow[]>;

  /** Membuat penugasan baru (tglSelesai null). */
  createPenugasan(data: PenugasanCreateData): Promise<void>;
}

/**
 * Port unit-of-work penempatan massal. Baca, validasi, dan tulis HARUS
 * terjadi dalam satu transaksi Serializable: memvalidasi di luar transaksi
 * membuka write skew — dua penempatan bersamaan untuk pegawai yang sama
 * sama-sama lolos cek "sudah punya penugasan aktif", lalu keduanya menulis.
 * Tidak ada unique constraint di `penugasan_jabatan` yang menahannya, dan
 * RepeatableRead pun tidak — Postgres hanya menolak write skew pada
 * isolasi Serializable. Isolasi dijamin implementasi.
 */
export interface IPenugasanJabatanStore {
  withSerializableTx<T>(fn: (tx: IPenempatanMassalTx) => Promise<T>): Promise<T>;
}
