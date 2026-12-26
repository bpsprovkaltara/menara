// SEMENTARA: cetak screenshot ke log CI untuk review; dihapus sebelum PR siap.
import { expect, test, type Page } from "@playwright/test";
import { berkasStatus } from "./langkah";

test.use({ storageState: berkasStatus("admin@test.local") });

async function cetak(page: Page, nama: string, fullPage = false): Promise<void> {
  const b64 = (await page.screenshot({ type: "jpeg", quality: 80, fullPage })).toString("base64");
  const potong = 6000;
  const n = Math.ceil(b64.length / potong);
  for (let i = 0; i < n; i++) {
    console.log(`LAYAR|${nama}|${i}|${n}|${b64.slice(i * potong, (i + 1) * potong)}`);
  }
}

test("layar unit kerja desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/unit-kerja");
  await expect(page.getByText("Daftar unit kerja", { exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await cetak(page, "01-daftar");
  await cetak(page, "01b-daftar-penuh", true);
  await page.locator("summary").filter({ hasText: "BPS Kabupaten Malinau" }).click();
  await expect(page.getByRole("link", { name: "Buka profil unit kerja" })).toBeVisible();
  await cetak(page, "02-pilih-malinau");
  await page.getByRole("searchbox", { name: "Cari pegawai, formasi, atau satker" }).fill("Nadya");
  await expect(page.getByText("Nadya Prameswari, SST").first()).toBeVisible();
  await cetak(page, "03-cari-nadya");
});

test("layar unit kerja ponsel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/unit-kerja");
  await expect(page.getByText("Daftar unit kerja", { exact: true })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await cetak(page, "04-ponsel");
});
