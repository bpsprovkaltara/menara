/**
 * Fitur `kartu-filter-daftar`: halaman daftar memakai kartu filter sendiri
 * (ListToolbar) di atas konten, tanpa PageHeader terlihat.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

const HALAMAN: { url: string; langkah: string; cari?: string }[] = [
  { url: "/pegawai/status-data", langkah: "01-status-data", cari: "Cari pegawai" },
  { url: "/kenaikan-pangkat/pegawai", langkah: "02-pak-pegawai", cari: "Cari pegawai" },
  { url: "/mutasi/pegawai", langkah: "03-mutasi-pegawai", cari: "Cari pegawai" },
  { url: "/perencanaan/peta-jabatan", langkah: "04-peta-jabatan", cari: "Cari peta jabatan" },
  { url: "/perencanaan/penempatan", langkah: "05-penempatan" },
  { url: "/perencanaan/proyeksi", langkah: "06-proyeksi" },
  { url: "/perencanaan/rencana", langkah: "07-rencana", cari: "Cari pegawai" },
];

test("kartu-filter-daftar: chip, cari, dan ringkasan dalam satu kartu", async ({ page }) => {
  const bukti = new Bukti("kartu-filter-daftar");
  for (const h of HALAMAN) {
    await page.goto(h.url);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(main.getByRole("navigation", { name: "Satuan Kerja" })).toBeVisible();
    if (h.cari) await expect(main.getByRole("searchbox", { name: h.cari })).toBeVisible();
    else await expect(main.getByRole("searchbox")).toHaveCount(0);
    if (h.url === "/perencanaan/peta-jabatan") {
      // Tabel formasi muat di kartu pada 1280px: kolom Aksi yang menempel tidak menutup Terisi/Gap.
      const wadah = main.locator("table").first().locator("xpath=..");
      const [lebarIsi, lebarTampak] = await wadah.evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(lebarIsi).toBeLessThanOrEqual(lebarTampak);
      await expect(main.getByRole("columnheader", { name: "Terisi" })).toBeVisible();
    }
    await bukti.layar(page, h.langkah);
  }
});
