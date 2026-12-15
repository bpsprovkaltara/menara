/**
 * Fitur `petugas-layanan`: ADMIN menetapkan seorang pegawai sebagai petugas layanan
 * satker lewat form, melihatnya berstatus "Berlaku", lalu mengakhirinya.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

/**
 * DatePicker DS (popover kalender) tidak bisa di-`fill`: buka, mundur satu bulan
 * agar tanggal pasti sudah lewat, lalu klik hari. Mengembalikan YYYY-MM-DD.
 */
async function pilihTanggalBulanLalu(page: Page, grup: Locator, hari: number): Promise<string> {
  await grup.getByRole("button").first().click();
  const kalender = page.getByRole("grid");
  await page.getByRole("button", { name: /previous|sebelum/i }).click();
  await kalender.getByRole("button").filter({ hasText: new RegExp(`^${hari}$`) }).first().click();
  const kini = new Date();
  const lalu = new Date(kini.getFullYear(), kini.getMonth() - 1, hari);
  return `${lalu.getFullYear()}-${String(lalu.getMonth() + 1).padStart(2, "0")}-${String(hari).padStart(2, "0")}`;
}

test("petugas-layanan: tetapkan lalu akhiri petugas satker", async ({ page }) => {
  const bukti = new Bukti("petugas-layanan");
  const [{ jumlah }] = await bukti.db<{ jumlah: number }>("01-sebelum", "SELECT count(*)::int AS jumlah FROM petugas_layanan");
  expect(jumlah).toBe(0);

  // ID pegawai demo seed (10000000-0000-0000-0000-00000000000N) bukan UUID RFC (versi 0) dan ditolak
  // validasi uuid() route; produksi memakai uuid v4. Prasyarat: beri satu pegawai demo UUID v4.
  await bukti.db("00-prasyarat-uuid", "UPDATE pegawai SET id = 'b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1' WHERE id = '10000000-0000-0000-0000-000000000001' RETURNING id");

  await page.goto("/petugas-layanan");
  // Rute lama dialihkan permanen ke modul Layanan.
  await expect(page).toHaveURL(/\/layanan\/petugas$/);
  await expect(
    page.getByRole("navigation", { name: "Layanan Kepegawaian" }).getByRole("link", { name: "Petugas Layanan" }),
  ).toHaveAttribute("aria-current", "page");
  // h1 sr-only: tab aktif sudah menamai halaman.
  await expect(page.getByRole("heading", { name: "Petugas Layanan", level: 1 })).toHaveCount(1);
  await expect(page.getByText("Belum ada petugas", { exact: true }).first()).toBeVisible();
  await bukti.layar(page, "02-kosong");

  // Form penetapan ada di drawer kanan (FormSheet, role dialog); daftar tetap satu tabel.
  await page.getByRole("button", { name: "Tetapkan petugas" }).click();
  const dialogTetapkan = page.getByRole("dialog", { name: "Tetapkan petugas layanan" });
  await dialogTetapkan.getByRole("combobox", { name: "Satker", exact: true }).click();
  await page.getByRole("option", { name: "BPS Provinsi Kalimantan Utara" }).click();
  await dialogTetapkan.getByRole("combobox", { name: "Pegawai", exact: true }).click();
  await page.getByRole("option", { name: "Aulia Rahman, S.ST., M.Si." }).click();
  const mulai = await pilihTanggalBulanLalu(page, dialogTetapkan.getByRole("group", { name: "Tanggal mulai" }), 1);
  await bukti.layar(page, "03-drawer-tetapkan");
  await dialogTetapkan.getByRole("button", { name: "Tetapkan", exact: true }).click();
  await expect(dialogTetapkan).toBeHidden();
  const baris = await bukti.db<{ tanggal_mulai: string; tanggal_selesai: string | null }>(
    "03-tertetapkan",
    "SELECT tanggal_mulai::text, tanggal_selesai::text FROM petugas_layanan",
  );
  expect(baris).toHaveLength(1);
  await expect(page.getByRole("cell", { name: "Berlaku", exact: true })).toBeVisible();
  await bukti.layar(page, "04-berlaku");

  await page.getByRole("button", { name: /^Akhiri penetapan/ }).click();
  const dialogAkhiri = page.getByRole("dialog", { name: "Akhiri penetapan" });
  const selesai = await pilihTanggalBulanLalu(page, dialogAkhiri.getByRole("group", { name: "Tanggal selesai" }), 2);
  await dialogAkhiri.getByRole("button", { name: "Simpan" }).click();
  await expect(dialogAkhiri).toBeHidden();
  await expect(page.getByRole("cell", { name: "Berakhir", exact: true })).toBeVisible();
  const [akhir] = await bukti.db<{ tanggal_selesai: string }>("05-diakhiri", "SELECT tanggal_selesai::text FROM petugas_layanan");
  expect(baris[0].tanggal_mulai).toBe(mulai);
  expect(akhir.tanggal_selesai).toBe(selesai);
  await bukti.layar(page, "06-berakhir");
});
