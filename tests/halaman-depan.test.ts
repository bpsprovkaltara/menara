/** Halaman `/`: tamu melihat halaman depan, pengguna yang sudah masuk langsung ke dashboard. */
import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "bun:test";
import { hoisted } from "./helpers/bun-compat";
import { RedirectSignal, renderPage } from "./helpers/render-page";

const mocks = hoisted(() => ({ auth: vi.fn() }));

vi.mock("@/infrastructure/auth", () => ({ auth: mocks.auth }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new RedirectSignal(url);
  },
}));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-uji" }) }));

const { default: Home } = await import("../src/app/page");

describe("halaman depan", () => {
  it("menampilkan judul dan tautan masuk kepada tamu", async () => {
    mocks.auth.mockResolvedValueOnce(null);
    const html = await renderPage(Home);
    expect(html).toContain("Rencanakan orangnya sebelum kursinya kosong.");
    expect(html.match(/href="\/login"/g)).toHaveLength(3);
    expect(html).toContain("adalah contoh.");
  });

  it("menyertakan gambar diam sungai untuk peramban tanpa WebGL", async () => {
    mocks.auth.mockResolvedValueOnce(null);
    const html = await renderPage(Home);
    const files = html.match(/\/landing\/sungai-[a-z-]+\.webp/g) ?? [];
    expect(new Set(files).size).toBe(4);
    for (const file of files) expect(existsSync(`public${file}`)).toBe(true);
  });

  it("mengalihkan pengguna yang sudah masuk ke dashboard", async () => {
    mocks.auth.mockResolvedValueOnce({ user: { id: "u-1" } });
    await expect(renderPage(Home)).rejects.toMatchObject({ url: "/dashboard" });
  });
});
