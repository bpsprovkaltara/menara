/** Klien HTTP Kinara tanpa jaringan: header, pemetaan status, validasi skema, kerahasiaan. */
import { describe, expect, it } from "bun:test";
import { KinaraTimHttpClient } from "../src/infrastructure/kinara/KinaraTimHttpClient";
import { bacaKonfigurasiKinara, buatKlienKinaraDariEnv } from "../src/infrastructure/kinara/config";
import { KinaraClientError } from "../src/core/repositories/IKinaraTimClient";
import contoh from "./fixtures/kinara/tim-keanggotaan-snapshot.example.json";

const KUNCI = "knr_rahasia-uji";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const klien = (fetchImpl: typeof fetch) => new KinaraTimHttpClient({ baseUrl: "https://kinara.example.test", apiKey: KUNCI, fetchImpl });
const galat = async (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e as KinaraClientError);

describe("KinaraTimHttpClient", () => {
  it("snapshot: Bearer, path, query; respons divalidasi", async () => {
    let req: { url: string; init?: RequestInit } | undefined;
    const c = klien((async (url: URL, init?: RequestInit) => {
      req = { url: String(url), init };
      return json(contoh);
    }) as unknown as typeof fetch);
    const page = await c.snapshot({ limit: 50, after: "abc", snapshotCursor: null });
    expect(page.items.length).toBe(1);
    expect(req!.url).toBe("https://kinara.example.test/api/v1/sync/tim/keanggotaan/snapshot?limit=50&after=abc");
    expect((req!.init!.headers as Record<string, string>).Authorization).toBe(`Bearer ${KUNCI}`);
    expect(req!.init!.redirect).toBe("error");
  });

  it("changes memakai path changes dan skema changes", async () => {
    let url = "";
    const c = klien((async (u: URL) => {
      url = String(u);
      return json({ items: [], nextCursor: "7", hasMore: false });
    }) as unknown as typeof fetch);
    expect((await c.changes({ cursor: "5" })).nextCursor).toBe("7");
    expect(url).toContain("/changes?cursor=5");
  });

  it.each([
    [401, "KUNCI_DITOLAK"],
    [403, "CAKUPAN_KURANG"],
    [400, "CURSOR_DITOLAK"],
    [500, "GALAT_SERVER"],
  ] as const)("status %i menjadi %s", async (status, kode) => {
    const e = await galat(klien((async () => json({ error: "detail rahasia" }, status)) as unknown as typeof fetch).snapshot({}));
    expect(e).toBeInstanceOf(KinaraClientError);
    expect(e!.code).toBe(kode);
    expect(e!.message).not.toContain("rahasia");
  });

  it("jaringan putus dan timeout dipetakan; kunci tidak muncul di pesan", async () => {
    const putus = await galat(klien((async () => { throw new TypeError(`fetch gagal ${KUNCI}`); }) as unknown as typeof fetch).snapshot({}));
    expect(putus!.code).toBe("TIDAK_TERJANGKAU");
    expect(putus!.message).not.toContain(KUNCI);
    const lambat = await galat(klien((async () => { throw new DOMException("t", "TimeoutError"); }) as unknown as typeof fetch).snapshot({}));
    expect(lambat!.code).toBe("TIMEOUT");
  });

  it("respons bukan JSON atau tidak sesuai skema: galat kontrak tanpa nilai data", async () => {
    const bukanJson = await galat(klien((async () => new Response("<html>", { status: 200 })) as unknown as typeof fetch).snapshot({}));
    expect(bukanJson!.code).toBe("KONTRAK_TIDAK_COCOK");
    const rusak = { ...contoh, items: [{ ...contoh.items[0], isKetua: "NIP-199001012020011001" }] };
    const e = await galat(klien((async () => json(rusak)) as unknown as typeof fetch).snapshot({}));
    expect(e!.code).toBe("KONTRAK_TIDAK_COCOK");
    expect(e!.message).toContain("items.0.isKetua");
    expect(e!.message).not.toContain("199001012020011001");
  });
});

describe("konfigurasi", () => {
  it("mati bila alamat atau kunci kosong", () => {
    expect(bacaKonfigurasiKinara({})).toBeNull();
    expect(bacaKonfigurasiKinara({ KINARA_BASE_URL: "https://x.test" })).toBeNull();
    expect(bacaKonfigurasiKinara({ KINARA_SYNC_API_KEY: "k", KINARA_BASE_URL: "  " })).toBeNull();
    expect(buatKlienKinaraDariEnv({})).toBeNull();
  });
  it("mati bila alamat tidak valid atau cleartext non-loopback", () => {
    const k = (u: string) => bacaKonfigurasiKinara({ KINARA_BASE_URL: u, KINARA_SYNC_API_KEY: "k" });
    expect(k("bukan url")).toBeNull();
    expect(k("http://kinara.example.test")).toBeNull();
    expect(k("ftp://localhost")).toBeNull();
    expect(k("https://kinara.example.test")).not.toBeNull();
    for (const u of ["http://localhost:3000", "http://127.0.0.1:3000", "http://[::1]:3000"]) expect(k(u)).not.toBeNull();
  });
  it("aktif bila keduanya ada", () => {
    expect(buatKlienKinaraDariEnv({ KINARA_BASE_URL: "https://x.test", KINARA_SYNC_API_KEY: "k" })).toBeInstanceOf(KinaraTimHttpClient);
  });
});
