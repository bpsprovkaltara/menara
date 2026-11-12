import assert from "node:assert/strict";
import { describe, it, vi } from "bun:test";
import { requestBulkRescore } from "../src/app/(dashboard)/mutasi/bulk-rescore";

describe("requestBulkRescore", () => {
  it("returns data for a successful response", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      success: true,
      data: { periode: "2026", diproses: 3, gagal: [] },
    })));

    const result = await requestBulkRescore("/rescore", "2026", fetcher);

    assert.equal(result.success, true);
    assert.equal(result.success && result.data.diproses, 3);
  });

  it("returns an error instead of reporting success when the request fails", async () => {
    const fetcher = vi.fn(async () => new Response(
      JSON.stringify({ success: false, error: "Tidak dapat menghitung ulang" }),
      { status: 500 },
    ));

    const result = await requestBulkRescore("/rescore", "2026", fetcher);

    assert.deepEqual(result, { success: false, error: "Tidak dapat menghitung ulang" });
  });

  it("uses the HTTP status when an invalid response has no error message", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ success: false }), { status: 502 }));

    assert.deepEqual(await requestBulkRescore("/rescore", "2026", fetcher), {
      success: false,
      error: "Gagal (502)",
    });
  });

  it("normalizes a network failure", async () => {
    const fetcher = vi.fn(async () => { throw new Error("Jaringan terputus"); });

    assert.deepEqual(await requestBulkRescore("/rescore", "2026", fetcher), {
      success: false,
      error: "Jaringan terputus",
    });
  });
});
