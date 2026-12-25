/**
 * Cari langsung di toolbar daftar lain (selain Pegawai, yang diuji di
 * pegawai-pilih-salin): hasil berubah tanpa Enter, URL ikut, fokus tetap.
 */
import { expect, test, type Page } from "@playwright/test";
import { berkasStatus } from "./langkah";

test.use({ viewport: { width: 1440, height: 900 } });

async function potret(page: Page, nama: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(`${nama}.png`) });
}

const KASUS = [
  { akun: "admin@test.local", url: "/mutasi/pegawai", label: "Cari pegawai", kata: "Nadya", param: /search=Nadya/, nama: "06-mutasi-pegawai" },
  { akun: "admin@test.local", url: "/perencanaan/jabatan", label: "Cari jabatan atau ejaannya", kata: "Statistisi", param: /search=Statistisi/, nama: "07-katalog-jabatan" },
  { akun: "superadmin@test.local", url: "/sistem/pengguna", label: "Cari nama atau email pengguna", kata: "Uji Admin", param: /q=Uji(\+|%20)Admin/, nama: "08-kelola-pengguna" },
];

for (const k of KASUS) {
  test.describe(k.url, () => {
    test.use({ storageState: berkasStatus(k.akun) });

    test(`cari langsung di ${k.url} tanpa Enter`, async ({ page }) => {
      await page.goto(k.url);
      const cari = page.getByRole("searchbox", { name: k.label });
      await cari.fill(k.kata);
      await expect(page).toHaveURL(k.param);
      await expect(cari).toBeFocused();
      await expect(cari).toHaveValue(k.kata);
      await potret(page, k.nama);
    });
  });
}
