/** Halaman `/login`: seirama dengan halaman depan, dengan form yang tetap berlabel. */
import { existsSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "bun:test";
import { renderPage } from "./helpers/render-page";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-uji" }) }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const { default: LoginPage } = await import("../src/app/login/page");

describe("halaman login", () => {
  let html = "";
  beforeAll(async () => {
    html = await renderPage(LoginPage);
  });

  it("memakai gaya halaman depan dan logonya kembali ke sana", () => {
    expect(html).toContain('class="landing font-uji');
    expect(html).toMatch(/<a [^>]*href="\/"/);
    expect(html).toContain("Masuk ke Menara");
    expect(html).toContain("Rencanakan orangnya sebelum kursinya kosong.");
  });

  it("gerak masuknya CSS, jadi judul dan form sudah ada di HTML awal", () => {
    expect(html).toMatch(/<h1 class="enter[^"]*" style="--step:0">/);
    expect(html).toContain('class="enter" style="--step:1"');
  });

  it("menampilkan form berlabel dengan password tersembunyi", () => {
    expect(html).toContain('for="email"');
    expect(html).toContain('for="password"');
    expect(html.match(/<input[^>]*id="password"[^>]*>/)?.[0]).toContain('type="password"');
    expect(html).toContain('aria-label="Tampilkan password"');
  });

  it("menyertakan gambar diam sungai untuk peramban tanpa WebGL", () => {
    const files = html.match(/\/landing\/sungai-[a-z-]+\.webp/g) ?? [];
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(existsSync(`public${file}`)).toBe(true);
  });
});
