/** Halaman `/`: tamu melihat halaman depan, pengguna yang sudah masuk langsung ke dashboard. */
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

  it("mengalihkan pengguna yang sudah masuk ke dashboard", async () => {
    mocks.auth.mockResolvedValueOnce({ user: { id: "u-1" } });
    await expect(renderPage(Home)).rejects.toMatchObject({ url: "/dashboard" });
  });
});
