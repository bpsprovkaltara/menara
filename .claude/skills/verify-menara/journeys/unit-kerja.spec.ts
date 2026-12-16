/**
 * Fitur `unit-kerja`: ADMIN membuka pohon organisasi (satker → pita jabatan →
 * formasi → pegawai), memilih satker, lalu membuka profil unit kerja.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

test("unit-kerja: pohon satker, detail node, profil unit", async ({ page }) => {
  const bukti = new Bukti("unit-kerja");
  const [{ jumlah }] = await bukti.db<{ jumlah: number }>(
    "01-satker",
    "SELECT count(*)::int AS jumlah FROM unit_kerja WHERE deleted_at IS NULL AND kode_bps IS NOT NULL",
  );

  await page.goto("/unit-kerja");
  await expect(page.getByRole("heading", { name: "Unit Kerja", level: 1 })).toBeVisible();
  await expect(page.getByText(`${jumlah} satker`)).toBeVisible();
  await expect(page.getByText("Pilih node pada daftar untuk melihat detail.")).toBeVisible();
  await bukti.layar(page, "02-pohon");

  // Baris satker adalah <summary> tanpa role ARIA tersendiri: pegangan lewat teks satker.
  await page.locator("summary").filter({ hasText: "BPS Kabupaten Malinau" }).click();
  await expect(page.getByText("Pilih node pada daftar untuk melihat detail.")).toBeHidden();
  const profil = page.getByRole("link", { name: "Buka profil unit kerja" });
  await expect(profil).toBeVisible();
  await bukti.layar(page, "03-node-malinau");

  // Pencarian membuka cabang yang cocok dan menyembunyikan yang lain.
  await page.getByRole("searchbox", { name: "Cari pegawai, formasi, atau satker" }).fill("Nadya");
  await expect(page.getByText("Nadya Prameswari, SST").first()).toBeVisible();
  await expect(page.locator("summary").filter({ hasText: "BPS Kabupaten Malinau" })).toHaveCount(0);
  await bukti.layar(page, "03b-cari-nadya");
  await page.getByRole("searchbox", { name: "Cari pegawai, formasi, atau satker" }).fill("");

  // Daftar dan bagan bergantian di kartu yang sama.
  await page.getByRole("tab", { name: "Bagan" }).click();
  await expect(page.getByText("Bagan organisasi", { exact: true })).toBeVisible();
  await expect(page.locator("summary")).toHaveCount(0);
  await bukti.layar(page, "03c-bagan");
  await page.getByRole("tab", { name: "Daftar" }).click();
  await page.locator("summary").filter({ hasText: "BPS Kabupaten Malinau" }).click();

  await profil.click();
  await expect(page).toHaveURL(/\/unit-kerja\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Malinau");
  await bukti.layar(page, "04-profil-malinau");
});
