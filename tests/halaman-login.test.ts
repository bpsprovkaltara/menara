/** Halaman `/login`: seirama dengan halaman depan, SSO-first saat aktif, dan form lokal tetap berlabel. */
import { existsSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it, vi } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { SSO_ERROR_MESSAGES } from "@/shared/config/accounts-sso";
import { renderPage, searchParamsOf } from "./helpers/render-page";

vi.mock("next/font/local", () => ({ default: () => ({ variable: "font-uji" }) }));
vi.mock("next-auth/react", () => ({ signIn: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/infrastructure/auth", () => ({ auth: vi.fn(async () => null) }));
vi.mock("@/shared/lib/authz", () => ({ refreshSessionUser: vi.fn(async () => null) }));

const { default: LoginPage } = await import("../src/app/login/page");
const { SsoStillOpen } = await import("../src/app/auth/sso/complete/sso-complete-client");

const ssoAsli = process.env.ACCOUNTS_SSO_ENABLED;
afterEach(() => {
  if (ssoAsli === undefined) delete process.env.ACCOUNTS_SSO_ENABLED;
  else process.env.ACCOUNTS_SSO_ENABLED = ssoAsli;
});

describe("halaman login saat SSO mati", () => {
  let html = "";
  beforeAll(async () => {
    delete process.env.ACCOUNTS_SSO_ENABLED;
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

  it("menampilkan form berlabel dengan password tersembunyi tanpa tombol SSO", () => {
    expect(html).toContain('for="email"');
    expect(html).toContain('for="password"');
    expect(html.match(/<input[^>]*id="password"[^>]*>/)?.[0]).toContain('type="password"');
    expect(html).toContain('aria-label="Tampilkan password"');
    expect(html).not.toContain("Masuk dengan SSO BPS Kaltara");
    expect(html).not.toContain("Akses admin darurat");
  });

  it("mengabaikan sso_error saat SSO mati", async () => {
    delete process.env.ACCOUNTS_SSO_ENABLED;
    const hasil = await renderPage(LoginPage, { searchParams: searchParamsOf({ sso_error: "no_access" }) });
    expect(hasil).not.toContain(SSO_ERROR_MESSAGES.no_access);
  });

  it("menyertakan gambar diam sungai untuk peramban tanpa WebGL", () => {
    const files = html.match(/\/landing\/sungai-[a-z-]+\.webp/g) ?? [];
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(existsSync(`public${file}`)).toBe(true);
  });
});

describe("halaman login saat SSO aktif", () => {
  it("menampilkan tombol SSO dan tautan akses darurat tanpa kolom email atau password", async () => {
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    const html = await renderPage(LoginPage, { searchParams: searchParamsOf({}) });
    expect(html).toContain("Masuk dengan SSO BPS Kaltara");
    expect(html).toContain("Akses admin darurat");
    expect(html).toContain('href="/login?local=1"');
    expect(html).not.toContain('id="email"');
    expect(html).not.toContain('id="password"');
  });

  it("meneruskan next dan callbackUrl yang sah ke tautan akses darurat, menolak alamat luar", async () => {
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    const dariNext = await renderPage(LoginPage, { searchParams: searchParamsOf({ next: "/saya?tab=1" }) });
    expect(dariNext).toContain('href="/login?local=1&amp;next=%2Fsaya%3Ftab%3D1"');

    const dariCallback = await renderPage(LoginPage, {
      searchParams: searchParamsOf({ callbackUrl: "/layanan/antrean" }),
    });
    expect(dariCallback).toContain('href="/login?local=1&amp;next=%2Flayanan%2Fantrean"');

    const alamatLuar = await renderPage(LoginPage, {
      searchParams: searchParamsOf({ next: "https://jahat.example/x" }),
    });
    expect(alamatLuar).toContain('href="/login?local=1"');
  });

  it.each(["no_access", "sso_denied", "sso_unavailable"] as const)(
    "menampilkan pesan bahasa Indonesia untuk sso_error=%s",
    async (kode) => {
      process.env.ACCOUNTS_SSO_ENABLED = "true";
      const html = await renderPage(LoginPage, { searchParams: searchParamsOf({ sso_error: kode }) });
      expect(html).toContain('role="alert"');
      expect(html).toContain(SSO_ERROR_MESSAGES[kode]);
    },
  );

  it("tombol SSO dan tautan darurat naik masuk lewat CSS setelah judul", async () => {
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    const html = await renderPage(LoginPage, { searchParams: searchParamsOf({}) });
    expect(html).toMatch(/<h1 class="enter[^"]*" style="--step:0">/);
    expect(html).toMatch(/<button[^>]*style="--step:1"[^>]*>Masuk dengan SSO BPS Kaltara/);
    expect(html).toMatch(/<a[^>]*style="--step:2"[^>]*>Akses admin darurat/);
  });

  it("membuka formulir lokal saat ?local=1", async () => {
    process.env.ACCOUNTS_SSO_ENABLED = "true";
    const html = await renderPage(LoginPage, { searchParams: searchParamsOf({ local: "1" }) });
    expect(html).toContain('id="email"');
    expect(html).toContain('id="password"');
    expect(html).not.toContain("Masuk dengan SSO BPS Kaltara");
  });
});

describe("kartu tab masih terbuka (/auth/sso/complete)", () => {
  it("menampilkan pesan berhasil masuk dan tombol sekunder buka di tab ini", () => {
    const html = renderToStaticMarkup(SsoStillOpen({ target: "/saya", error: null }));
    expect(html).toContain("Berhasil masuk");
    expect(html).toContain("Buka di tab ini");
    expect(html).toContain('href="/saya"');
  });

  it("menampilkan pesan galat dan tombol kembali ke halaman masuk", () => {
    const html = renderToStaticMarkup(SsoStillOpen({ target: "/login?sso_error=no_access", error: "no_access" }));
    expect(html).toContain("Belum berhasil masuk");
    expect(html).toContain("Kembali ke halaman masuk");
    expect(html).toContain('href="/login?sso_error=no_access"');
  });
});
