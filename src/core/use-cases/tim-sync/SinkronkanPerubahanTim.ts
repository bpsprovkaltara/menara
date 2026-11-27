/**
 * Sinkronisasi rutin: tarik changes dari cursor tersimpan. Tiap halaman: HTTP di luar
 * transaksi, lalu satu transaksi (tulis + majukan cursor), jadi gagal di tengah halaman
 * tidak memajukan cursor dan ulang melanjutkan dari halaman itu. Entri changes memuat
 * keadaan lengkap, jadi menerapkan halaman yang sama dua kali menghasilkan keadaan sama.
 */
import { ConflictError } from "@/core/errors/domain-error";
import type { DomainError } from "@/core/errors/domain-error";
import { KinaraClientError, type IKinaraTimClient } from "@/core/repositories/IKinaraTimClient";
import { LeaseHilangError, type IKinaraTimSyncStore, type LeaseSinkron, type RingkasanSinkron } from "@/core/repositories/IKinaraTimSyncStore";
import { MAKS_HALAMAN, UKURAN_HALAMAN, pesanGagal } from "@/core/use-cases/tim-sync/SinkronkanSnapshotTim";
import { err, ok, type Result } from "@/shared-kernel/result";

export type HasilSinkronPerubahan =
  | { status: "BERHASIL"; ringkasan: RingkasanSinkron; tidakLengkap: number }
  | { status: "GAGAL"; pesan: string };

export class SinkronkanPerubahanTim {
  constructor(
    private readonly client: IKinaraTimClient | null,
    private readonly store: IKinaraTimSyncStore,
    private readonly opsi: { ttlMs?: number } = {},
  ) {}

  async execute(input: { actorId: string | null }): Promise<Result<HasilSinkronPerubahan, DomainError>> {
    if (!this.client) return err(new ConflictError("Sinkronisasi Kinara belum dikonfigurasi."));
    const ttl = this.opsi.ttlMs ?? 10 * 60_000;
    const lease = await this.store.ambilLease(ttl);
    if (!lease) return err(new ConflictError("Sinkronisasi sedang berjalan."));
    try {
      return ok(await this.jalankan(this.client, lease, ttl, input.actorId));
    } catch (e) {
      const pesan = pesanGagal(e);
      console.error(`[kinara-tim-sync] gagal: ${e instanceof Error ? e.name : "unknown"}`);
      if (!(e instanceof LeaseHilangError)) await this.store.catatGagal(lease, pesan, input.actorId);
      return ok({ status: "GAGAL", pesan });
    }
  }

  private async jalankan(client: IKinaraTimClient, lease: LeaseSinkron, ttl: number, actorId: string | null): Promise<HasilSinkronPerubahan> {
    // Dibaca setelah lease dipegang: tidak ada yang bisa memajukan cursor di antaranya.
    const keadaan = await this.store.baca();
    if (!keadaan.cursor) throw new KinaraClientError("KONTRAK_TIDAK_COCOK", "Belum ada snapshot awal; muat snapshot dulu.");
    let cursor = keadaan.cursor;
    let dariSnapshot = keadaan.cursorJenis === "SNAPSHOT";
    let halaman = 0;
    for (;;) {
      const page = await client.changes({
        limit: UKURAN_HALAMAN,
        cursor: dariSnapshot ? null : cursor,
        snapshotCursor: dariSnapshot ? cursor : null,
      });
      halaman += 1;
      await this.store.tulisPerubahan(lease, page, ttl);
      if (!page.hasMore) break;
      if ((page.nextCursor === cursor && !dariSnapshot) || page.items.length === 0 || halaman >= MAKS_HALAMAN) {
        throw new KinaraClientError("KONTRAK_TIDAK_COCOK", "Kinara mengirim penomoran halaman yang tidak valid.");
      }
      cursor = page.nextCursor;
      dariSnapshot = false;
    }
    return { status: "BERHASIL", ...(await this.store.selesaikanPerubahan(lease, { halaman }, actorId)) };
  }
}
