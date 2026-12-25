/**
 * Daftar pegawai: kolom username, cari langsung (tanpa Enter), pilih lintas
 * pencarian, dan Salin dengan kolom pilihan. Data demo seed (sintetis).
 * Tangkapan layar ditulis ke outputDir untuk review UI.
 */
import { expect, test, type Page } from "@playwright/test";
import { periksaAksesibilitas } from "./aksesibilitas";
import { berkasStatus } from "./langkah";

test.use({
  storageState: berkasStatus("admin@test.local"),
  viewport: { width: 1440, height: 900 },
});

async function potret(page: Page, nama: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(`${nama}.png`) });
  // SEMENTARA (review PR #133): salin tangkapan ke log CI; dihapus sebelum merge.
  if (process.env.CI) {
    const b64 = (await page.screenshot({ type: "jpeg", quality: 80 })).toString("base64");
    for (let i = 0; i * 8000 < b64.length; i++) {
      console.log(`SHOT|${nama}|${i}|${b64.slice(i * 8000, (i + 1) * 8000)}`);
    }
  }
}

test("username tampil, cari langsung, pilih lintas pencarian, lalu salin", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/pegawai");

  await expect(page.getByRole("columnheader", { name: "Username" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "demo.statistisi" })).toBeVisible();
  await potret(page, "01-daftar-username");

  // Cari langsung: hasil berubah tanpa menekan Enter; URL ikut terisi.
  const cari = page.getByRole("searchbox", { name: "Cari pegawai" });
  await cari.fill("Nadya");
  await expect(page).toHaveURL(/search=Nadya/);
  await expect(page.getByRole("link", { name: "Aulia Rahman, S.ST., M.Si." })).toHaveCount(0);
  await expect(cari).toBeFocused();
  await potret(page, "02-cari-langsung");

  await page.getByRole("checkbox", { name: "Pilih Nadya Prameswari, SST" }).click();

  // Cari berdasarkan username; pilihan sebelumnya tetap tersimpan.
  await cari.fill("demo.pranata");
  await expect(page).toHaveURL(/search=demo\.pranata/);
  await page.getByRole("checkbox", { name: "Pilih Rizki Fadilah, S.Kom." }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 pegawai dipilih" })).toBeVisible();

  await cari.fill("");
  await expect(page).not.toHaveURL(/search=/);
  await expect(page.getByRole("checkbox", { name: "Pilih Nadya Prameswari, SST" })).toBeChecked();
  await potret(page, "03-terpilih");
  await periksaAksesibilitas(page);

  await page.getByRole("button", { name: "Salin…" }).click();
  await page.getByRole("checkbox", { name: "Username" }).click();
  await expect(page.getByRole("button", { name: "Salin 2 pegawai" })).toBeVisible();
  await potret(page, "04-panel-salin");

  await page.getByRole("button", { name: "Salin 2 pegawai" }).click();
  await expect(page.getByText("2 pegawai disalin", { exact: true })).toBeVisible();
  const teks = await page.evaluate(() => navigator.clipboard.readText());
  const baris = teks.split("\n");
  expect(baris[0]).toBe("No.\tNama\tNIP\tUsername\tJabatan");
  expect(baris[1]).toMatch(/^1\tNadya Prameswari, SST\t/);
  expect(baris[1]).toContain("\tdemo.statistisi\t");
  expect(baris[2]).toMatch(/^2\tRizki Fadilah, S\.Kom\.\t/);
  await potret(page, "05-tersalin");
});
