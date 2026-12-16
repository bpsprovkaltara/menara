/**
 * Fitur `perbaikan-ui-kecil`: tautan antrean Kenaikan Pangkat memakai param
 * `status`, status usulan tak dikenal tidak membuat galat, tautan Atasan ke
 * detail atasan, dan Nonaktifkan Akun lewat dialog konfirmasi.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

const KEPALA_PROVINSI = "10000000-0000-0000-0000-000000000001";
const STATISTISI_MUDA = "10000000-0000-0000-0000-000000000002";
const SQL_STATUS = "select id, email, is_active from users where email = $1";

test("perbaikan-ui-kecil: antrean KP, status usulan, atasan, nonaktifkan akun", async ({ browser, baseURL }) => {
  const bukti = new Bukti("perbaikan-ui-kecil");

  const admin = await browser.newContext({ baseURL, storageState: "e2e/.auth/admin.json" });
  const page = await admin.newPage();

  // 1. Ringkasan KP: kartu antrean memakai ?status=, "Perlu Dokumen" bukan tautan.
  await page.goto("/kenaikan-pangkat");
  const antrean = page.getByRole("region", { name: "Antrean Tindak Lanjut" });
  await expect(antrean.locator('a[href="/kenaikan-pangkat/usulan?status=SIAP_USUL"]')).toHaveCount(1);
  await expect(antrean.locator('a[href="/kenaikan-pangkat/usulan?status=DIUSULKAN"]')).toHaveCount(1);
  await expect(antrean.locator("a").filter({ hasText: "Perlu Dokumen" })).toHaveCount(0);
  await expect(antrean.locator('a[href*="statusDokumen"], a[href*="statusUsulan"]')).toHaveCount(0);
  await bukti.layar(page, "01-ringkasan-kp", antrean);

  await antrean.locator('a[href="/kenaikan-pangkat/usulan?status=SIAP_USUL"]').click();
  await expect(page).toHaveURL(/\/kenaikan-pangkat\/usulan\?status=SIAP_USUL$/);
  await bukti.layar(page, "02-usulan-siap-usul");

  // 2. Status tak dikenal diabaikan, bukan galat 500.
  const res = await page.goto("/kenaikan-pangkat/usulan?status=BOGUS");
  expect(res?.status()).toBe(200);
  await expect(page.locator("main").getByRole("heading", { level: 1 })).toHaveCount(1);
  await bukti.layar(page, "03-usulan-status-bogus");

  // 3. Atasan membuka detail atasan.
  await page.goto(`/pegawai/${STATISTISI_MUDA}`);
  const atasan = page.locator(`main a[href="/pegawai/${KEPALA_PROVINSI}"]`);
  await expect(atasan).toHaveCount(1);
  await atasan.click();
  await expect(page).toHaveURL(new RegExp(`/pegawai/${KEPALA_PROVINSI}$`));
  await bukti.layar(page, "04-detail-atasan");

  // 4. Siapkan pegawai + akun baru (UUID v4 asli) lewat UI untuk uji Nonaktifkan Akun.
  const unik = String(Date.now()).slice(-6);
  const namaBaru = `Uji Nonaktif ${unik}`;
  const nipBaru = `199901012024${unik}`;
  const emailBaru = `uji.nonaktif.${unik}@test.local`;

  await page.goto("/pegawai");
  await page.getByRole("button", { name: "Tambah Pegawai" }).click();
  const drawer = page.getByRole("dialog", { name: "Tambah Pegawai" });
  await expect(drawer).toBeVisible();
  await drawer.locator('input[name="namaLengkap"]').fill(namaBaru);
  await drawer.locator('input[name="nip"]').fill(nipBaru);
  await drawer.locator('input[name="email"]').fill(emailBaru);
  await drawer.getByRole("combobox", { name: /Satuan Kerja/ }).click();
  await page.getByRole("option", { name: /BPS Provinsi/i }).first().click();
  await drawer.locator('input[name="jabatan"]').fill("Statistisi Ahli Pertama");
  await drawer.getByRole("combobox", { name: /Jenis Jabatan/ }).click();
  await page.getByRole("option", { name: /Fungsional/i }).click();
  await drawer.getByRole("combobox", { name: /Golongan/ }).click();
  await page.getByRole("option", { name: /III\/a/i }).first().click();
  await drawer
    .locator("div")
    .filter({ hasText: /^Tanggal Masuk/ })
    .getByRole("button", { name: "Pilih tanggal" })
    .first()
    .click();
  await page.getByRole("gridcell").getByRole("button").filter({ hasText: /^15$/ }).first().click();
  await drawer.getByRole("button", { name: "Tambah Pegawai" }).click();
  await expect(drawer).toBeHidden();

  await page.getByRole("link", { name: `Lihat detail ${namaBaru}` }).click();
  await expect(page.getByRole("heading", { name: namaBaru, level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Buat Akun" }).click();
  const sheetAkun = page.getByRole("dialog", { name: "Buat Akun Login" });
  await expect(sheetAkun).toBeVisible();
  await sheetAkun.locator('input[name="password"]').fill("SandiSementara123!");
  await sheetAkun.getByRole("button", { name: "Buat Akun" }).click();
  await expect(page.getByRole("button", { name: "Nonaktifkan Akun" })).toBeVisible();
  await admin.close();

  // 5. Nonaktifkan Akun di Kelola Pengguna: Batal tidak mengubah apa pun; konfirmasi menonaktifkan; Aktifkan memulihkan.
  const sa = await browser.newContext({ baseURL, storageState: "e2e/.auth/superadmin.json" });
  const sp = await sa.newPage();
  await sp.goto("/sistem/pengguna");
  const baris = sp.getByRole("row").filter({ hasText: namaBaru });
  await baris.getByRole("button", { name: "Kelola" }).click();
  const sheet = sp.getByRole("dialog", { name: new RegExp(`Kelola ${namaBaru}`) });
  await expect(sheet).toBeVisible();

  await sheet.getByRole("button", { name: "Nonaktifkan Akun" }).click();
  const konfirmasi = sp.getByRole("dialog", { name: "Nonaktifkan akun ini?" });
  await expect(konfirmasi).toBeVisible();
  await bukti.layar(sp, "05-dialog-konfirmasi", konfirmasi);
  await konfirmasi.getByRole("button", { name: "Batal" }).click();
  await expect(konfirmasi).toBeHidden();
  const setelahBatal = await bukti.db<{ is_active: boolean }>("06-setelah-batal", SQL_STATUS, [emailBaru]);
  expect(setelahBatal[0]?.is_active).toBe(true);

  await sheet.getByRole("button", { name: "Nonaktifkan Akun" }).click();
  await konfirmasi.getByRole("button", { name: "Nonaktifkan" }).click();
  await expect(konfirmasi).toBeHidden();
  await expect(sheet.getByRole("button", { name: "Aktifkan Akun" })).toBeVisible();
  const setelahNonaktif = await bukti.db<{ is_active: boolean }>("07-setelah-nonaktif", SQL_STATUS, [emailBaru]);
  expect(setelahNonaktif[0]?.is_active).toBe(false);
  await bukti.layar(sp, "07-setelah-nonaktif", sheet);

  await sheet.getByRole("button", { name: "Aktifkan Akun" }).click();
  await expect(sheet.getByRole("button", { name: "Nonaktifkan Akun" })).toBeVisible();
  const pulih = await bukti.db<{ is_active: boolean }>("08-setelah-aktifkan", SQL_STATUS, [emailBaru]);
  expect(pulih[0]?.is_active).toBe(true);
  await sa.close();
});
