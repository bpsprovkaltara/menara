/**
 * Screenshot halaman ringkasan modul (Perencanaan, Kenaikan Pangkat, Mutasi &
 * Tugas Belajar) di desktop dan layar sempit, untuk review visual grafik dan
 * infografis. Bukan uji regresi piksel: gambar disimpan ke
 * `test-results/ringkasan-screenshots/` dan diunggah workflow
 * `ui-screenshots.yml` sebagai artefak. Hanya data demo sintetis dari seed;
 * tidak ada yang disimpan.
 *
 * Dijalankan hanya bila `E2E_SCREENSHOTS=1` (lihat playwright.config.ts),
 * supaya suite E2E biasa tidak bertambah lama.
 */
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { berkasStatus } from "./langkah";

const FOLDER = path.join("test-results", "ringkasan-screenshots");

const UKURAN = [
  { kode: "desktop", viewport: { width: 1440, height: 900 } },
  { kode: "sempit", viewport: { width: 390, height: 844 } },
] as const;

/** `siap`: elemen yang menandai konten utama selesai dirender (data demo atau keadaan kosong). */
const HALAMAN: { kode: string; path: string; judul: string; siap: (page: Page) => Locator }[] = [
  {
    kode: "perencanaan",
    path: "/perencanaan",
    judul: "Kondisi Formasi — Perencanaan Kebutuhan (ABK)",
    siap: (page) => page.getByText(/Dari pegawai ke kursi formasi|ABK belum diimpor|Belum ada kebutuhan ABK/).first(),
  },
  {
    kode: "kenaikan-pangkat",
    path: "/kenaikan-pangkat",
    judul: "Kenaikan Pangkat",
    siap: (page) => page.getByText("Tahapan", { exact: true }),
  },
  {
    kode: "mutasi",
    path: "/mutasi",
    judul: "Mutasi & Tugas Belajar",
    siap: (page) => page.getByText(/PERIODE|Belum ada penilaian kelayakan/).first(),
  },
];

/** Tunggu grafik ECharts melukis canvas dan font selesai dimuat. */
async function tungguGrafikSiap(page: Page): Promise<void> {
  const main = page.locator("main");
  const kartuGrafik = main.getByText(/^(Distribusi Bulan Kenaikan Pangkat|Top 10 Skor)/);
  if ((await kartuGrafik.count()) > 0) {
    await main.locator("canvas").first().waitFor({ state: "visible" });
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Dua frame: ECharts melukis pada frame setelah setOption.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

test.describe("screenshot halaman ringkasan", () => {
  test.use({ storageState: berkasStatus("admin@test.local"), reducedMotion: "reduce" });

  for (const ukuran of UKURAN) {
    for (const halaman of HALAMAN) {
      test(`${halaman.kode} — ${ukuran.kode}`, async ({ page }, testInfo) => {
        await page.setViewportSize(ukuran.viewport);
        await page.goto(halaman.path);
        await expect(page.getByRole("heading", { level: 1, name: halaman.judul })).toBeAttached();

        await expect(halaman.siap(page)).toBeVisible();
        await tungguGrafikSiap(page);

        // AppShell menggulir di dalam <main> (h-dvh), jadi `fullPage` hanya
        // menangkap viewport. Tinggikan viewport setinggi konten lalu potret.
        const tinggiKonten = await page.evaluate(() => {
          const main = document.querySelector("main");
          return main ? Math.ceil(main.getBoundingClientRect().top + main.scrollHeight) : 0;
        });
        await page.setViewportSize({
          width: ukuran.viewport.width,
          height: Math.min(8000, Math.max(ukuran.viewport.height, tinggiKonten)),
        });
        await tungguGrafikSiap(page);

        const berkas = path.join(FOLDER, `${halaman.kode}-${ukuran.kode}.png`);
        await page.screenshot({ path: berkas, animations: "disabled" });
        await testInfo.attach(`${halaman.kode}-${ukuran.kode}`, { path: berkas, contentType: "image/png" });

        // DESIGN.md: tidak ada isi yang melebar ke samping di 390 px. <main>
        // memakai overflow-x-hidden, jadi luapan akan terpotong diam-diam.
        const melebar = await page.evaluate(() => {
          const main = document.querySelector("main");
          return main ? main.scrollWidth - main.clientWidth : 0;
        });
        expect(melebar).toBeLessThanOrEqual(0);
      });
    }
  }
});
