/**
 * Rekaman motion untuk review visual (bukan uji perilaku): menelusuri navigasi
 * sidebar, collapse sidebar, popover, dialog, sheet, tab, dan menu mobile
 * dengan jeda agar transisinya terlihat di video. Video selalu direkam dan
 * diunggah CI sebagai artefak `motion-recording`. Hanya data demo; tidak ada
 * yang disimpan (setiap overlay ditutup dengan Escape).
 */
import { expect, test, type Page } from "@playwright/test";
import { berkasStatus } from "./langkah";

const UKURAN = { width: 1280, height: 720 };
const PONSEL = { width: 390, height: 844 };

/**
 * Jeda tetap agar animasi tertangkap kamera. Ini bukan penantian kondisi
 * (yang tetap memakai assertion web-first), jadi tidak memakai
 * `page.waitForTimeout`.
 */
async function tahan(ms = 700): Promise<void> {
  await new Promise((selesai) => setTimeout(selesai, ms));
}

function menu(page: Page) {
  return page.getByRole("navigation", { name: "Menu" });
}

// Video harus di tingkat file (opsi worker); ukuran sama untuk kedua viewport.
test.use({ video: { mode: "on", size: UKURAN } });

async function bukaLewatSidebar(page: Page, label: string, pathname: string): Promise<void> {
  await menu(page).getByRole("link", { name: label, exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === pathname);
  await tahan();
}

test.describe("rekaman motion desktop", () => {
  test.use({
    storageState: berkasStatus("admin@test.local"),
    viewport: UKURAN,
  });

  test("navigasi, sidebar, overlay, dan tab", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(menu(page)).toBeVisible();
    await tahan();

    // Transisi halaman lewat sidebar (segmen berbeda dan grup route yang sama).
    await bukaLewatSidebar(page, "Pegawai", "/pegawai");
    await bukaLewatSidebar(page, "Unit Kerja", "/unit-kerja");

    // Disclosure daftar unit kerja: satker ditutup lalu dibuka lagi.
    const malinau = page.locator("details").filter({
      has: page.locator("summary", { hasText: "BPS Kabupaten Malinau" }),
    });
    await malinau.locator("summary").first().click();
    await expect(malinau.first()).not.toHaveAttribute("open", "");
    await tahan();
    await malinau.locator("summary").first().click();
    await expect(malinau.first()).toHaveAttribute("open", "");
    await tahan();

    await bukaLewatSidebar(page, "Dashboard", "/dashboard");

    // Collapse lalu expand sidebar.
    await page.getByRole("button", { name: "Tutup sidebar" }).click();
    await expect(page.getByRole("button", { name: "Buka sidebar" })).toBeVisible();
    await tahan();
    await page.getByRole("button", { name: "Buka sidebar" }).click();
    await expect(page.getByRole("button", { name: "Tutup sidebar" })).toBeVisible();
    await tahan();

    // Popover notifikasi di topbar.
    await page.getByRole("button", { name: /^Notifikasi/ }).click();
    await expect(page.getByText("Notifikasi", { exact: true })).toBeVisible();
    await tahan();
    await page.keyboard.press("Escape");
    await tahan();

    await bukaLewatSidebar(page, "Pegawai", "/pegawai");

    // Popover filter ListToolbar.
    await page.getByRole("button", { name: /^Filter/ }).click();
    await expect(page.getByLabel("Jenis jabatan")).toBeVisible();
    await tahan();
    await page.keyboard.press("Escape");
    await tahan();

    // Dialog (FormDialog sinkronisasi), dibuka lalu ditutup tanpa unggah.
    await page.getByRole("button", { name: "Import Excel" }).click();
    const dialog = page.getByRole("dialog", { name: "Sinkronisasi Pegawai" });
    await expect(dialog).toBeVisible();
    await tahan();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await tahan();

    // Sheet (FormSheet tambah pegawai), dibuka lalu ditutup tanpa simpan.
    await page.getByRole("button", { name: "Tambah Pegawai" }).click();
    const sheet = page.getByRole("dialog", { name: "Tambah Pegawai" });
    await expect(sheet).toBeVisible();
    await tahan();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await tahan();
  });
});

test.describe("rekaman motion ponsel", () => {
  test.use({
    storageState: berkasStatus("admin@test.local"),
    viewport: PONSEL,
  });

  test("menu mobile dibuka, ditutup, lalu dipakai bernavigasi", async ({ page }) => {
    await page.goto("/dashboard");
    const buka = page.getByRole("button", { name: "Buka menu" });
    await expect(buka).toBeVisible();
    await tahan();

    await buka.click();
    const navigasi = page.getByRole("dialog", { name: "Navigasi" });
    await expect(navigasi).toBeVisible();
    await tahan();
    await page.keyboard.press("Escape");
    await expect(navigasi).toBeHidden();
    await tahan();

    await buka.click();
    await expect(navigasi).toBeVisible();
    await tahan();
    await navigasi.getByRole("link", { name: "Pegawai", exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/pegawai");
    await tahan();
  });
});
