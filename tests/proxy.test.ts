/**
 * src/proxy.ts: pengalihan halaman saat SSO aktif. Alurnya bersama Auth.js diuji di
 * `accounts-sso.integration.test.ts`, dan di build sungguhan oleh `e2e/accounts-sso.spec.ts`.
 */

import { existsSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { NextRequest } from "next/server";
import { Glob } from "bun";

const authMock = hoisted(() => vi.fn());
vi.mock("@/infrastructure/auth", () => ({ auth: authMock }));

import { proxy, config } from "@/proxy";

const req = (path: string, method = "GET") => new NextRequest(`http://test${path}`, { method });
const originalSso = process.env.ACCOUNTS_SSO_ENABLED;

beforeEach(() => authMock.mockReset());
afterEach(() => {
  if (originalSso === undefined) delete process.env.ACCOUNTS_SSO_ENABLED;
  else process.env.ACCOUNTS_SSO_ENABLED = originalSso;
});

describe("proxy", () => {
  it.each(["/login", "/dashboard", "/saya"])("SSO mati: %s diteruskan tanpa memeriksa sesi", async (path) => {
    delete process.env.ACCOUNTS_SSO_ENABLED;
    const res = await proxy(req(path));
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(authMock).not.toHaveBeenCalled();
  });

  it("SSO aktif: halaman tanpa sesi → /login dengan tujuan lengkap", async () => {
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    authMock.mockResolvedValue(null);
    const res = await proxy(req("/layanan?kelompok=ditutup"));
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("callbackUrl")).toBe("/layanan?kelompok=ditutup");
  });

  it("SSO aktif: halaman dengan sesi dan server action diteruskan", async () => {
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    authMock.mockResolvedValue({ user: { id: "u-1" } });
    expect((await proxy(req("/dashboard"))).headers.get("x-middleware-next")).toBe("1");
    authMock.mockResolvedValue(null);
    expect((await proxy(req("/saya", "POST"))).headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy config", () => {
  it("berkasnya sejajar dengan folder app, satu-satunya tempat yang dibaca Next.js", () => {
    expect(existsSync("src/app/layout.tsx") && existsSync("src/proxy.ts")).toBe(true);
    expect(existsSync("proxy.ts")).toBe(false);
  });

  it("matcher mencakup /login dan setiap halaman (dashboard), tanpa API", () => {
    const halaman = [...new Glob("**/page.tsx").scanSync("src/app/(dashboard)")].map(
      (berkas) => berkas.replace(/\([^)]*\)\//g, "").split("/")[0],
    );
    expect(new Set(config.matcher)).toEqual(new Set(["/login", ...halaman.map((h) => `/${h}/:path*`)]));
  });
});
