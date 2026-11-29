/**
 * Muat snapshot keanggotaan tim dari Kinara ke salinan baca.
 *
 * Urutan: lease (fencing token) -> tiap halaman: HTTP di luar transaksi, lalu satu
 * transaksi idempoten -> halaman terakhir: sapu + simpan cursor + lepas lease dalam
 * satu transaksi (cursor tidak pernah lebih maju dari data yang commit).
 */
import { ConflictError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { KinaraClientError, type IKinaraTimClient } from "@/core/repositories/IKinaraTimClient";
import {
  LeaseHilangError,
  type IKinaraTimSyncStore,
  type LeaseSinkron,
  type RingkasanSinkron,
} from "@/core/repositories/IKinaraTimSyncStore";
import { err, ok, type Result } from "@/shared-kernel/result";

export type HasilSinkronSnapshot =
  | { status: "BERHASIL"; ringkasan: RingkasanSinkron }
  | { status: "GAGAL"; pesan: string };

export const UKURAN_HALAMAN = 200;
/** Pagar loop bila Kinara mengulang halaman yang sama. */
export const MAKS_HALAMAN = 5000;

/** Pesan baca-manusia tanpa isi payload; galat tak dikenal tidak dibocorkan. */
export function pesanGagal(e: unknown): string {
  if (e instanceof KinaraClientError) return e.message;
  if (e instanceof LeaseHilangError) return "Sinkronisasi dihentikan karena lease hilang; coba lagi.";
  return "Sinkronisasi gagal karena galat internal.";
}

export class SinkronkanSnapshotTim {
  constructor(
    private readonly client: IKinaraTimClient | null,
    private readonly store: IKinaraTimSyncStore,
    private readonly opsi: { ttlMs?: number } = {},
  ) {}

  async execute(input: { actorId: string | null }): Promise<Result<HasilSinkronSnapshot, DomainError>> {
    if (!this.client) return err(new ConflictError("Sinkronisasi Kinara belum dikonfigurasi."));
    const ttl = this.opsi.ttlMs ?? 10 * 60_000;
    const lease = await this.store.ambilLease(ttl);
    if (!lease) return err(new ConflictError("Sinkronisasi sedang berjalan."));

    try {
      return ok(await this.jalankan(this.client, lease, ttl, input.actorId));
    } catch (e) {
      const pesan = pesanGagal(e);
      // Log hanya jenis galat: tanpa pesan asli, payload, atau kunci.
      console.error(`[kinara-tim-sync] gagal: ${e instanceof Error ? e.name : "unknown"}`);
      if (!(e instanceof LeaseHilangError)) await this.store.catatGagal(lease, pesan, input.actorId);
      return ok({ status: "GAGAL", pesan });
    }
  }

  private async jalankan(client: IKinaraTimClient, lease: LeaseSinkron, ttl: number, actorId: string | null): Promise<HasilSinkronSnapshot> {
    let after: string | null = null;
    let snapshotCursor: string | null = null;
    let halaman = 0;
    let baris = 0;
    for (;;) {
      const page = await client.snapshot({ limit: UKURAN_HALAMAN, after, snapshotCursor });
      snapshotCursor ??= page.snapshotCursor;
      halaman += 1;
      baris += await this.store.tulisHalaman(lease, page.items, ttl);
      if (!page.hasMore) break;
      if (!page.nextAfterId || page.nextAfterId === after || halaman >= MAKS_HALAMAN) {
        throw new KinaraClientError("KONTRAK_TIDAK_COCOK", "Kinara mengirim penomoran halaman yang tidak valid.");
      }
      after = page.nextAfterId;
    }
    const ringkasan = await this.store.selesaikanSnapshot(lease, { cursor: snapshotCursor!, halaman, baris }, actorId);
    return { status: "BERHASIL", ringkasan };
  }
}
