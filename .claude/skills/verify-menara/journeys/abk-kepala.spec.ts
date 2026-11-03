/**
 * Fitur `abk-kepala`: KEPALA melihat kondisi ABK (kebutuhan vs tersedia) unit
 * yang dipimpinnya dan berpindah tahun kebutuhan.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/kepala.json" });

test("abk-kepala: rekap selisih per satker dan pilih tahun", async ({ page }) => {
  const bukti = new Bukti("abk-kepala");

  await page.goto("/kepala/abk");
  await expect(page.getByRole("heading", { name: "Kondisi ABK Unit Saya", level: 1 })).toBeVisible();
  await expect(page.getByText("Belum ada data ABK")).toHaveCount(0);
  const tahun = page.getByRole("group", { name: "Tahun kebutuhan" });
  await expect(tahun.getByRole("link")).not.toHaveCount(0);
  const baris = page.getByRole("table").getByRole("rowgroup").last().getByRole("row");
  await expect(baris.filter({ hasText: "BPS Provinsi Kalimantan Utara" })).toHaveCount(1);
  await bukti.layar(page, "01-rekap-default");

  const judul = page.getByText(/KONDISI ABK — TAHUN \d{4}/i);
  const dipilih = (await judul.textContent())!.match(/\d{4}/)![0];
  const pilihan = (await tahun.getByRole("link").allTextContents()).map((t) => t.trim());
  const lain = pilihan.find((t) => t !== dipilih)!;
  await tahun.getByRole("link", { name: lain }).click();
  await expect(page).toHaveURL(new RegExp(`/kepala/abk\\?tahun=${lain}$`));
  await expect(judul).toContainText(lain);
  await bukti.layar(page, `02-tahun-${lain}`);
});
