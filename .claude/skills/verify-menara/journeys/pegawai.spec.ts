/**
 * Fitur `pegawai`: ADMIN mencari pegawai di daftar, memfilter satker, lalu
 * membuka detail. Jumlah di daftar dicocokkan dengan DB.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

test("pegawai: daftar, cari, filter satker, buka detail", async ({ page }) => {
  const bukti = new Bukti("pegawai");
  const [{ jumlah }] = await bukti.db<{ jumlah: number }>(
    "01-jumlah",
    "SELECT count(*)::int AS jumlah FROM pegawai WHERE deleted_at IS NULL",
  );

  await page.goto("/pegawai");
  // h1 hanya untuk pembaca layar: tab "Pegawai" yang aktif menamai halaman.
  await expect(page.getByRole("heading", { name: "Pegawai", level: 1 })).toHaveCount(1);
  await expect(page.getByText(`${jumlah} pegawai terdaftar`)).toBeVisible();
  const baris = page.getByRole("table").getByRole("rowgroup").last().getByRole("row");
  await expect(baris).toHaveCount(jumlah);
  await bukti.layar(page, "02-daftar");

  await page.getByRole("navigation", { name: "Satuan Kerja" }).getByRole("button", { name: "Malinau" }).click();
  await expect(page.getByRole("navigation", { name: "Satuan Kerja" }).getByRole("button", { name: "Malinau" })).toHaveAttribute("aria-pressed", "true");
  await expect(baris).toHaveCount(1);
  await expect(baris.first()).toContainText("BPS Kabupaten Malinau");
  await bukti.layar(page, "03-filter-malinau");

  const semua = page.getByRole("navigation", { name: "Satuan Kerja" }).getByRole("button", { name: "Seluruh Kaltara" });
  await semua.click();
  await expect(semua).toHaveAttribute("aria-pressed", "true");
  await expect(baris).toHaveCount(jumlah);
  // Pencarian diterapkan saat form disubmit (Enter), bukan saat mengetik.
  const cari = page.getByRole("searchbox", { name: "Cari pegawai" });
  await cari.fill("Nadya");
  await cari.press("Enter");
  await expect(page).toHaveURL(/[?&]search=Nadya/);
  await expect(baris).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Hapus filter Cari: Nadya" })).toBeVisible();
  await bukti.layar(page, "04-cari-nadya");

  // Filter sekunder tinggal di popover; badge filter aktif bisa dihapus satu per satu.
  await page.getByRole("button", { name: /^Filter/ }).click();
  await expect(page.getByRole("combobox", { name: "Jenis jabatan" })).toBeVisible();
  await bukti.layar(page, "04b-popover-filter");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Lihat detail Nadya Prameswari, SST" }).click();
  await expect(page).toHaveURL(/\/pegawai\/10000000-0000-0000-0000-000000000002$/);
  await expect(page.getByRole("heading", { name: "Nadya Prameswari, SST", level: 1 })).toBeVisible();
  await expect(page.getByText("199203152014102001").first()).toBeVisible();
  await bukti.layar(page, "05-detail");
});
