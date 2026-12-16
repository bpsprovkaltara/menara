/**
 * Fitur `navigasi-sidebar`: sidebar bertingkat satu level (K3 Kepegawaian
 * sejajar, modul proses bertingkat), sinkronisasi item aktif saat berpindah
 * lewat tautan di konten halaman utama, flyout rail diciutkan, dan drawer HP.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test("navigasi-sidebar: buka/tutup, sinkron tautan utama, flyout rail, HP", async ({
  browser,
  baseURL,
}) => {
  const bukti = new Bukti("navigasi-sidebar");

  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 1440, height: 900 },
    storageState: "e2e/.auth/admin.json",
  });
  const page = await ctx.newPage();

  // 1. Desktop: Kepegawaian sejajar (link), modul proses bertingkat (button disclosure).
  await page.goto("/dashboard");
  const sidebar = page.locator("aside").first();
  await expect(sidebar.getByRole("link", { name: "Pegawai", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Unit Kerja", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Status Data", exact: true })).toBeVisible();

  const btnKp = sidebar.getByRole("button", { name: "Kenaikan Pangkat" });
  await expect(btnKp).toHaveAttribute("aria-expanded", "false");
  await btnKp.click();
  await expect(btnKp).toHaveAttribute("aria-expanded", "true");
  await sidebar.getByRole("link", { name: "Ringkasan", exact: true }).click();
  await expect(page).toHaveURL(/\/kenaikan-pangkat$/);
  await expect(sidebar.getByRole("link", { name: "Ringkasan", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // Strip tab modul sudah dilepas dari atas halaman.
  await expect(page.getByRole("navigation", { name: "Navigasi Kenaikan Pangkat" })).toHaveCount(0);
  await bukti.layar(page, "01-desktop-kp-ringkasan");

  // 2. Sinkronisasi aktif saat berpindah lewat tautan konten halaman utama (Ringkasan KP -> Usulan KP).
  const antrean = page.getByRole("region", { name: "Antrean Tindak Lanjut" });
  await antrean.locator('a[href="/kenaikan-pangkat/usulan?status=SIAP_USUL"]').click();
  await expect(page).toHaveURL(/\/kenaikan-pangkat\/usulan\?status=SIAP_USUL$/);
  await expect(btnKp).toHaveAttribute("aria-expanded", "true");
  await expect(sidebar.getByRole("link", { name: "Usulan KP", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await bukti.layar(page, "02-sinkron-tautan-utama-usulan-kp");

  // 3. Auto-expand induk saat masuk langsung ke sub-halaman Perencanaan.
  await page.goto("/perencanaan/peta-jabatan");
  const btnPerencanaan = sidebar.getByRole("button", { name: "Perencanaan" });
  await expect(btnPerencanaan).toHaveAttribute("aria-expanded", "true");
  await expect(sidebar.getByRole("link", { name: "Peta Jabatan", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await bukti.layar(page, "03-auto-expand-perencanaan");

  // 4. Rail diciutkan: klik ikon Perencanaan membuka flyout menu sub-item.
  await page.getByRole("button", { name: "Tutup sidebar" }).click();
  await sidebar.getByRole("button", { name: "Perencanaan" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await bukti.layar(page, "04-collapsed-flyout");
  await menu.getByRole("menuitem", { name: "Katalog Jabatan" }).click();
  await expect(page).toHaveURL(/\/perencanaan\/jabatan$/);
  // Pulihkan rail terbuka agar cookie bersih.
  await page.getByRole("button", { name: "Buka sidebar" }).click();
  await ctx.close();

  // 5. Viewport HP (390x844): drawer menampilkan navigasi bertingkat.
  const mobileCtx = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    storageState: "e2e/.auth/admin.json",
  });
  const mp = await mobileCtx.newPage();
  await mp.goto("/dashboard");
  await mp.getByRole("button", { name: "Buka menu" }).click();
  const dialog = mp.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Mutasi & Tugas Belajar" }).click();
  await bukti.layar(mp, "05-mobile-drawer-bertingkat");
  await dialog.getByRole("link", { name: "Profil per Pegawai" }).click();
  await expect(mp).toHaveURL(/\/mutasi\/pegawai$/);
  await mobileCtx.close();
});
