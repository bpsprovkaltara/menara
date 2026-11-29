/**
 * Port penyimpanan sinkronisasi tim Kinara: salinan baca dan satu baris keadaan.
 * Implementasinya satu-satunya penulis tabel salinan.
 */
import type { KinaraChangeItem, KinaraKeanggotaan } from "@/shared/validations/kinara-tim-sync.validation";

export interface LeaseSinkron {
  /** Fencing token: tiap tulis harus membawa token ini. */
  token: number;
  /** Penanda putaran snapshot ini (untuk menyapu baris yang sudah tidak dikirim). */
  putaran: string;
}

export interface RingkasanSinkron {
  halaman: number;
  baris: number;
  belumCocok: number;
  dihapus: number;
  selesaiPada: string;
}

export type StatusSinkron = "IDLE" | "RUNNING" | "SUCCESS" | "FAILED";

export interface KeadaanSinkron {
  status: StatusSinkron;
  cursor: string | null;
  /** SNAPSHOT: cursor itu `snapshotCursor` (kirim sebagai snapshotCursor); CHANGES: `nextCursor`. */
  cursorJenis: "SNAPSHOT" | "CHANGES";
  lastSuccessAt: Date | null;
  lastFailureAt: Date | null;
  lastFailureMessage: string | null;
  summary: RingkasanSinkron | null;
  totalBaris: number;
  belumCocok: number;
}

/** Pemegang lease kehilangan lease (kedaluwarsa dan diambil pihak lain). Tidak ada yang ditulis. */
export class LeaseHilangError extends Error {
  constructor() {
    super("Lease sinkronisasi hilang.");
    this.name = "LeaseHilangError";
  }
}

export interface IKinaraTimSyncStore {
  /** Ambil lease atomik; `null` bila ada sinkronisasi lain yang masih berlaku. */
  ambilLease(ttlMs: number): Promise<LeaseSinkron | null>;
  /** Satu transaksi: periksa fencing, perpanjang lease, upsert idempoten tiap baris. */
  tulisHalaman(lease: LeaseSinkron, items: KinaraKeanggotaan[], ttlMs: number): Promise<number>;
  /** Satu transaksi: periksa fencing, sapu baris lama, simpan cursor+ringkasan, lepas lease, audit. */
  selesaikanSnapshot(
    lease: LeaseSinkron,
    hasil: { cursor: string; halaman: number; baris: number },
    actorId: string | null,
  ): Promise<RingkasanSinkron>;
  /**
   * Satu transaksi: periksa fencing, terapkan item changes berurutan (keadaan lengkap,
   * jadi idempoten) dan majukan cursor ke `nextCursor`. Gagal di tengah = tidak ada yang commit.
   */
  tulisPerubahan(lease: LeaseSinkron, halaman: { items: KinaraChangeItem[]; nextCursor: string }, ttlMs: number): Promise<number>;
  /**
   * Satu transaksi: periksa fencing, cocokkan ulang baris yang pegawainya belum cocok,
   * simpan ringkasan, lepas lease, audit. `tidakLengkap` = baris tanpa NIP/nama tim
   * (changes tidak memuatnya) yang hanya bisa dilengkapi snapshot.
   */
  selesaikanPerubahan(
    lease: LeaseSinkron,
    hasil: { halaman: number },
    actorId: string | null,
  ): Promise<{ ringkasan: RingkasanSinkron; tidakLengkap: number }>;
  /** Catat kegagalan dan lepas lease bila token masih pemegang; cursor dan salinan tidak diubah. */
  catatGagal(lease: LeaseSinkron, pesan: string, actorId: string | null): Promise<void>;
  baca(): Promise<KeadaanSinkron>;
}
