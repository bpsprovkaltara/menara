/**
 * Fitur `dashboard-hero`: enam bagian dashboard ADMIN dan kontrol cakupan
 * (aria-pressed, tanpa ikon centang) yang menyaring kartu jabatan.
 */
import path from "node:path";
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

test("dashboard-hero: tanpa aksi cepat, chip aktif tanpa centang", async ({ page }) => {
  const bukti = new Bukti("dashboard-hero");
  await page.goto("/dashboard");
  const cakupan = page.getByRole("group", { name: "Cakupan data" });
  const semua = cakupan.getByRole("button", { name: "Seluruh Kaltara" });
  await expect(semua).toHaveAttribute("aria-pressed", "true");
  await expect(semua.locator("svg")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Aksi cepat" })).toHaveCount(0);
  for (const nama of [
    "pejabat fungsional",
    "Perlu tindakan",
    "Usia dan jenis kelamin",
    /^Kebutuhan pegawai menurut ABK/,
    /^Agenda enam bulan ke depan/,
    /^Aktivitas terakhir/,
  ]) {
    await expect(page.getByRole("region", { name: nama })).toBeVisible();
  }
  await bukti.layar(page, "01-hero");

  await cakupan.getByRole("button", { name: /Malinau/ }).click();
  await expect(cakupan.getByRole("button", { name: /Malinau/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "pejabat fungsional" })).toContainText("di Malinau");
  await bukti.layar(page, "02-hero-malinau");
});

test("dashboard-hero: kolom cari top bar fokus dengan satu cincin membulat", async ({ browser, baseURL }) => {
  // Konteks 3x agar sudut cincin fokus terbaca di bukti.
  const konteks = await browser.newContext({ baseURL, storageState: "e2e/.auth/admin.json", deviceScaleFactor: 3 });
  const page = await konteks.newPage();
  await page.goto("/dashboard");
  const cari = page.getByPlaceholder("Cari halaman, pegawai…");
  await cari.click();
  await expect(cari).toBeFocused();
  // Pembungkus input tidak boleh punya cincin sendiri (sudut tajam di dalam cincin root).
  const bayangan = await page.locator('[data-slot="command-input-wrapper"]').first().evaluate((el) => getComputedStyle(el).boxShadow);
  expect(bayangan === "none" || !/\b2px\b/.test(bayangan)).toBe(true);
  const kotak = await page.locator("[cmdk-root]").first().boundingBox();
  if (!kotak) throw new Error("kolom cari top bar tidak terlihat");
  await page.screenshot({
    // Folder bukti milik test pertama; jangan new Bukti() lagi (ia mengosongkan folder).
    path: path.resolve(__dirname, "../../../../test-results/verify/dashboard-hero/03-cari-fokus.png"),
    clip: { x: kotak.x - 8, y: kotak.y - 8, width: 80, height: kotak.height + 16 },
  });
  await konteks.close();
});
