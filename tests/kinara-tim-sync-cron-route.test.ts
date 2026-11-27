/** Route cron sinkronisasi tim: rahasia Bearer, bukan sesi; tanpa Kinara = no-op. */
import { beforeEach, afterEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { ConflictError } from "../src/core/errors/domain-error";

const mocks = hoisted(() => ({ requireWrite: vi.fn(), sinkron: vi.fn(), status: vi.fn() }));

vi.mock("@/shared/lib/authz", () => ({ requireWrite: mocks.requireWrite }));
vi.mock("@/application/composition/kinara-tim-sync", () => ({
  resolveSinkronkanSnapshotTimUseCase: () => ({ execute: mocks.sinkron }),
  resolveBacaStatusSinkronTimUseCase: () => ({ execute: mocks.status }),
}));

import { POST } from "../src/app/api/cron/sinkronisasi-tim/route";

const SECRET = "rahasia-cron-uji";
const req = (auth?: string, headers: Record<string, string> = {}) =>
  new Request("http://x/api/cron/sinkronisasi-tim", {
    method: "POST",
    headers: { ...(auth ? { authorization: auth } : {}), ...headers },
  });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = SECRET;
  mocks.status.mockResolvedValue({ ok: true, value: { dikonfigurasi: true } });
  mocks.sinkron.mockResolvedValue({ ok: true, value: { status: "BERHASIL" } });
});
afterEach(() => {
  delete process.env.CRON_SECRET;
});

describe("rahasia", () => {
  it("benar: menjalankan sinkronisasi tanpa aktor", async () => {
    const res = await POST(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ status: "BERHASIL" });
    expect(mocks.sinkron).toHaveBeenCalledWith({ actorId: null });
  });

  it.each([[undefined], ["Bearer salah"], [`Basic ${SECRET}`], [SECRET], ["Bearer "]])("ditolak 401: %s", async (h) => {
    const res = await POST(req(h as string | undefined));
    expect(res.status).toBe(401);
    expect(mocks.sinkron).not.toHaveBeenCalled();
  });

  it("env belum diatur: semua ditolak 401, termasuk header kosong", async () => {
    delete process.env.CRON_SECRET;
    for (const h of [undefined, "Bearer ", "Bearer undefined", `Bearer ${SECRET}`]) {
      expect((await POST(req(h))).status).toBe(401);
    }
    expect(mocks.sinkron).not.toHaveBeenCalled();
  });

  it("cookie sesi tidak menggantikan rahasia", async () => {
    const res = await POST(req(undefined, { cookie: "authjs.session-token=abc" }));
    expect(res.status).toBe(401);
    expect(mocks.requireWrite).not.toHaveBeenCalled();
    expect(mocks.sinkron).not.toHaveBeenCalled();
  });
});

describe("keadaan sinkronisasi", () => {
  it("Kinara belum dikonfigurasi: 200 no-op tanpa menjalankan sinkronisasi", async () => {
    mocks.status.mockResolvedValue({ ok: true, value: { dikonfigurasi: false } });
    const res = await POST(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ status: "DILEWATI", alasan: "BELUM_DIKONFIGURASI" });
    expect(mocks.sinkron).not.toHaveBeenCalled();
  });

  it("bertabrakan dengan sinkronisasi lain (lease): 200 dilewati", async () => {
    mocks.sinkron.mockResolvedValue({ ok: false, error: new ConflictError("Sinkronisasi sedang berjalan.") });
    const res = await POST(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect((await res.json()).data).toEqual({ status: "DILEWATI", alasan: "SEDANG_BERJALAN" });
  });

  it("kegagalan sinkronisasi tetap 200 membawa status GAGAL", async () => {
    mocks.sinkron.mockResolvedValue({ ok: true, value: { status: "GAGAL", pesan: "x" } });
    const res = await POST(req(`Bearer ${SECRET}`));
    expect((await res.json()).data.status).toBe("GAGAL");
  });
});
