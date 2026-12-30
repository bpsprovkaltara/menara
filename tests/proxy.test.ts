/**
 * proxy.ts — coarse gate: API internal (kunci), /api/v1 dan /dashboard (sesi).
 * Bukan pengganti authorization per route; ini hanya memastikan gerbang kasar tidak longgar.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { Glob } from "bun";

const authMock = hoisted(() => vi.fn());
vi.mock("@/infrastructure/auth", () => ({ auth: authMock }));

import { proxy, config } from "../proxy";

const req = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://test${path}`, { headers });

const originalKey = process.env.INTERNAL_API_KEY;

beforeEach(() => {
  authMock.mockReset();
  process.env.INTERNAL_API_KEY = "kunci-uji";
});
afterEach(() => {
  if (originalKey === undefined) delete process.env.INTERNAL_API_KEY;
  else process.env.INTERNAL_API_KEY = originalKey;
});

describe("proxy /api/internal", () => {
  it("500 bila INTERNAL_API_KEY tidak dikonfigurasi (fail closed)", async () => {
    delete process.env.INTERNAL_API_KEY;
    const res = await proxy(req("/api/internal/pegawai", { "X-Internal-Api-Key": "apa-saja" }));
    expect(res.status).toBe(500);
  });

  it("401 tanpa header kunci", async () => {
    const res = await proxy(req("/api/internal/pegawai"));
    expect(res.status).toBe(401);
  });

  it("401 untuk kunci salah", async () => {
    const res = await proxy(req("/api/internal/pegawai", { "X-Internal-Api-Key": "salah" }));
    expect(res.status).toBe(401);
  });

  it("lolos untuk kunci benar tanpa memanggil auth()", async () => {
    const res = await proxy(req("/api/internal/pegawai", { "X-Internal-Api-Key": "kunci-uji" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(authMock).not.toHaveBeenCalled();
  });
});

describe("proxy /api/v1 dan /dashboard", () => {
  it("API v1 tanpa sesi → 401 JSON, bukan redirect", async () => {
    authMock.mockResolvedValue(null);
    const res = await proxy(req("/api/v1/pegawai"));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
  });

  it("dashboard tanpa sesi → redirect ke /login dengan callbackUrl", async () => {
    authMock.mockResolvedValue(null);
    const res = await proxy(req("/dashboard/pegawai"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("callbackUrl")).toBe("/dashboard/pegawai");
  });

  it.each(["/api/v1/pegawai", "/dashboard"])("%s dengan sesi → diteruskan", async (path) => {
    authMock.mockResolvedValue({ user: { id: "u-1" } });
    const res = await proxy(req(path));
    expect(res.status).toBe(200);
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("path lain diteruskan tanpa memeriksa sesi", async () => {
    const res = await proxy(req("/login"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(authMock).not.toHaveBeenCalled();
  });
});

describe("proxy config", () => {
  it("matcher mencakup API, /login, dan setiap halaman (dashboard)", () => {
    const halaman = [...new Glob("**/page.tsx").scanSync("src/app/(dashboard)")].map(
      (berkas) => berkas.replace(/\([^)]*\)\//g, "").split("/")[0],
    );
    expect(new Set(config.matcher)).toEqual(
      new Set(["/api/v1/:path*", "/api/internal/:path*", "/login", ...halaman.map((h) => `/${h}/:path*`)]),
    );
  });

  it("saat SSO mati, halaman selain /dashboard diteruskan tanpa memeriksa sesi", async () => {
    const res = await proxy(req("/saya"));
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(authMock).not.toHaveBeenCalled();
  });
});
