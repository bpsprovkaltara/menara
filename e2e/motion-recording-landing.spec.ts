/**
 * Rekaman gerak dan tangkapan layar halaman depan (`/`) untuk ditinjau manual,
 * bukan uji regresi visual. Tamu tanpa sesi; semua nama dan angka di halaman
 * ini contoh statis di kode, bukan data pegawai.
 *
 * Bingkai "-bergerak" sengaja diambil di tengah animasi Motion; bingkai lain
 * setelah gerak selesai. Gambar ke `test-results/landing-screenshots/`, video
 * ke folder hasil uji `motion-recording-landing-*`; keduanya diunggah workflow
 * `ui-screenshots.yml`. Dijalankan hanya bila `E2E_SCREENSHOTS=1`.
 */
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";

const FOLDER = path.join("test-results", "landing-screenshots");

/** Jeda tetap khusus rekaman, seperti `motion-recording.spec.ts`; bukan penantian kondisi. */
async function tahan(ms: number): Promise<void> {
  await new Promise((selesai) => setTimeout(selesai, ms));
}

/** `animations: "allow"` supaya bingkai di tengah gerak tidak dilompatkan ke akhir. */
function potret(page: Page, nama: string) {
  return page.screenshot({ path: path.join(FOLDER, `${nama}.png`), animations: "allow", caret: "hide" });
}

/** Lompat langsung (tanpa gulir halus) agar gerak masuk bagian itu terekam dari awal; sisakan ruang di atas judulnya. */
function lompatKe(target: Locator) {
  return target.evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 48, behavior: "instant" }));
}

/** Tombol hero muncul paling akhir; opacity ada di pembungkusnya, bukan di tautannya. */
function tombolHero(page: Page) {
  return page.getByRole("link", { name: "Masuk ke Menara" }).first().locator("..");
}

function judul(page: Page, name: string) {
  return page.getByRole("heading", { level: 2, name, exact: true });
}

test.use({ storageState: { cookies: [], origins: [] } });
test.use({ video: { mode: "on", size: { width: 1280, height: 720 } } });

test.describe("halaman depan desktop", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("gerak hero, tangga jenjang, proyeksi, peta, dan sinkronisasi", async ({ page }) => {
    test.setTimeout(120_000);

    await test.step("hero naik bergiliran", async () => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: "Rencanakan orangnya sebelum kursinya kosong." })).toBeVisible();
      await tahan(350);
      await potret(page, "landing-01-hero-bergerak");
      await expect(tombolHero(page)).toHaveCSS("opacity", "1");
      await tahan(1_200);
      await potret(page, "landing-02-hero");
    });

    await test.step("tangga jenjang tergambar", async () => {
      await lompatKe(judul(page, "Manajemen"));
      await page.evaluate(() => window.scrollBy({ top: 360, behavior: "instant" }));
      await tahan(900);
      await potret(page, "landing-03-tangga-bergerak");
      await tahan(2_000);
      await potret(page, "landing-04-tangga");
    });

    await test.step("kursi proyeksi terisi dan tahun berganti", async () => {
      await lompatKe(judul(page, "Terencana"));
      await page.evaluate(() => window.scrollBy({ top: 280, behavior: "instant" }));
      await tahan(700);
      await potret(page, "landing-05-proyeksi-bergerak");
      await tahan(1_500);
      await potret(page, "landing-06-proyeksi");
      const tahun = page.getByRole("button", { name: "2030", exact: true });
      await tahun.click();
      await expect(tahun).toHaveAttribute("aria-pressed", "true");
      await tahan(250);
      await potret(page, "landing-07-proyeksi-ganti-bergerak");
      await tahan(900);
      await potret(page, "landing-08-proyeksi-ganti");
    });

    await test.step("peta berpindah ke satuan kerja", async () => {
      await lompatKe(judul(page, "Kaltara"));
      await tahan(1_400);
      await potret(page, "landing-09-peta");
      const kantor = page.getByRole("button", { name: "BPS Kota Tarakan" });
      await kantor.click();
      await expect(kantor).toHaveAttribute("aria-pressed", "true");
      await tahan(300);
      await potret(page, "landing-10-peta-ganti-bergerak");
      await tahan(900);
      await potret(page, "landing-11-peta-ganti");
    });

    await test.step("garis Menara ke aplikasi lain", async () => {
      await lompatKe(judul(page, "Diubah sekali di Menara, sama di mana-mana."));
      await tahan(1_000);
      await potret(page, "landing-12-sinkron-bergerak");
      await tahan(1_800);
      await potret(page, "landing-13-sinkron");
    });

    await test.step("modul dan penutup", async () => {
      await lompatKe(judul(page, "Yang dikerjakan di Menara"));
      await tahan(1_200);
      await potret(page, "landing-14-modul");
      await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }));
      await expect(page.getByText("Setiap jendela ada orangnya.")).toHaveCSS("opacity", "1");
      await tahan(600);
      await potret(page, "landing-15-penutup");
    });
  });

  test("gerak dikurangi: konten tetap tampil", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(tombolHero(page)).toHaveCSS("opacity", "1");
    await lompatKe(judul(page, "Manajemen"));
    await page.evaluate(() => window.scrollBy({ top: 360, behavior: "instant" }));
    await tahan(1_200);
    await potret(page, "landing-16-gerak-dikurangi");
  });
});

test.describe("halaman depan ponsel 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hero, jenjang tegak, proyeksi, dan sinkronisasi", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("/");
    await expect(tombolHero(page)).toHaveCSS("opacity", "1");
    await tahan(1_000);
    await potret(page, "landing-17-ponsel-hero");
    await lompatKe(judul(page, "Manajemen"));
    await page.evaluate(() => window.scrollBy({ top: 300, behavior: "instant" }));
    await tahan(2_400);
    await potret(page, "landing-18-ponsel-jenjang");
    await lompatKe(judul(page, "Terencana"));
    await page.evaluate(() => window.scrollBy({ top: 300, behavior: "instant" }));
    await tahan(2_000);
    await potret(page, "landing-19-ponsel-proyeksi");
    await lompatKe(judul(page, "Diubah sekali di Menara, sama di mana-mana."));
    await tahan(2_400);
    await potret(page, "landing-20-ponsel-sinkron");
  });
});
