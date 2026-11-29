/**
 * Port klien Sync API tim Kinara (read-only). Dua operasi: `snapshot` untuk muat
 * awal/pemulihan, `changes` untuk rutin (diimplementasi tiket changes).
 */
import type { KinaraChangesPage, KinaraSnapshotPage } from "@/shared/validations/kinara-tim-sync.validation";

export type KinaraClientErrorCode =
  | "TIDAK_TERJANGKAU"
  | "TIMEOUT"
  | "KUNCI_DITOLAK"
  | "CAKUPAN_KURANG"
  | "CURSOR_DITOLAK"
  | "GALAT_SERVER"
  | "KONTRAK_TIDAK_COCOK";

/** Galat klien terketik. Pesan hanya teks tetap: tanpa isi payload, URL berparameter, atau kunci. */
export class KinaraClientError extends Error {
  constructor(readonly code: KinaraClientErrorCode, message: string) {
    super(message);
    this.name = "KinaraClientError";
  }
}

export interface IKinaraTimClient {
  snapshot(q: { limit?: number; after?: string | null; snapshotCursor?: string | null }): Promise<KinaraSnapshotPage>;
  changes(q: { limit?: number; cursor?: string | null; snapshotCursor?: string | null }): Promise<KinaraChangesPage>;
}
