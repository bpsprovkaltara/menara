/**
 * Modul: KinaraTimHttpClient
 * Tanggung jawab: Klien HTTP Sync API tim Kinara (Bearer API key). Respons divalidasi
 * dengan skema; galat dipetakan ke KinaraClientError terketik. Kunci, URL berparameter,
 * dan isi respons tidak pernah masuk pesan galat maupun log.
 */
import type { ZodType } from "zod";
import { KinaraClientError, type IKinaraTimClient } from "@/core/repositories/IKinaraTimClient";
import {
  KinaraChangesPageSchema,
  KinaraSnapshotPageSchema,
} from "@/shared/validations/kinara-tim-sync.validation";

export interface KinaraTimHttpConfig {
  baseUrl: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

const BASE_PATH = "/api/v1/sync/tim/keanggotaan";

export class KinaraTimHttpClient implements IKinaraTimClient {
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly cfg: KinaraTimHttpConfig) {
    this.fetchImpl = cfg.fetchImpl ?? fetch;
    this.timeoutMs = cfg.timeoutMs ?? 20_000;
  }

  snapshot(q: { limit?: number; after?: string | null; snapshotCursor?: string | null }) {
    return this.get("/snapshot", { limit: q.limit, after: q.after, snapshotCursor: q.snapshotCursor }, KinaraSnapshotPageSchema);
  }

  changes(q: { limit?: number; cursor?: string | null; snapshotCursor?: string | null }) {
    return this.get("/changes", { limit: q.limit, cursor: q.cursor, snapshotCursor: q.snapshotCursor }, KinaraChangesPageSchema);
  }

  private async get<T>(path: string, query: Record<string, string | number | null | undefined>, schema: ZodType<T>): Promise<T> {
    const url = new URL(BASE_PATH + path, this.cfg.baseUrl);
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));

    let res: Response;
    try {
      res = await this.fetchImpl(url, {
        method: "GET",
        headers: { Authorization: `Bearer ${this.cfg.apiKey}`, Accept: "application/json" },
        signal: AbortSignal.timeout(this.timeoutMs),
        // Jangan ikuti redirect: header Authorization tidak boleh pindah ke host lain.
        redirect: "error",
        cache: "no-store",
      });
    } catch (e) {
      const timeout = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
      throw timeout
        ? new KinaraClientError("TIMEOUT", "Kinara tidak menjawab tepat waktu.")
        : new KinaraClientError("TIDAK_TERJANGKAU", "Kinara tidak terjangkau.");
    }

    if (res.status === 401) throw new KinaraClientError("KUNCI_DITOLAK", "Kinara menolak kunci API.");
    if (res.status === 403) throw new KinaraClientError("CAKUPAN_KURANG", "Kunci API tidak punya cakupan tim:read.");
    if (res.status === 400) throw new KinaraClientError("CURSOR_DITOLAK", "Kinara menolak parameter permintaan.");
    if (!res.ok) throw new KinaraClientError("GALAT_SERVER", `Kinara membalas galat (HTTP ${res.status}).`);

    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new KinaraClientError("KONTRAK_TIDAK_COCOK", "Respons Kinara bukan JSON yang valid.");
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      // Hanya path field, tanpa nilai (nilai bisa memuat data pegawai).
      const paths = [...new Set(parsed.error.issues.slice(0, 5).map((i) => i.path.join(".")))].join(", ");
      throw new KinaraClientError("KONTRAK_TIDAK_COCOK", `Respons Kinara tidak sesuai kontrak (${paths}).`);
    }
    return parsed.data;
  }
}
