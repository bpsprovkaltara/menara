/**
 * Halaman Unit Kerja hanya memakai tampilan daftar: tidak ada tab Daftar/Bagan,
 * baris satker bisa dipilih untuk panel detail, dan pencarian tetap jalan.
 * Data demo seed (tanpa data pegawai nyata).
 */
import { expect, test } from "@playwright/test";
import { berkasStatus } from "./langkah";

test.use({ storageState: berkasStatus("admin@test.local") });

test("unit kerja tampil sebagai daftar saja", async ({ page }) => {
  await page.goto("/unit-kerja");
  await expect(page.getByRole("heading", { name: "Unit Kerja", level: 1 })).toBeVisible();
  await expect(page.getByText("Daftar unit kerja", { exact: true })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByText("Bagan organisasi")).toHaveCount(0);
  await expect(page.getByText("Pita jabatan", { exact: true })).toBeVisible();

  const malinau = page.locator("summary").filter({ hasText: "BPS Kabupaten Malinau" });
  await malinau.click();
  await expect(page.getByRole("link", { name: "Buka profil unit kerja" })).toBeVisible();

  const cari = page.getByRole("searchbox", { name: "Cari pegawai, formasi, atau satker" });
  await cari.fill("Nadya");
  await expect(page.getByText("Nadya Prameswari, SST").first()).toBeVisible();
  await expect(malinau).toHaveCount(0);
});
