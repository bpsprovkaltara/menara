/**
 * Fitur `petugas-layanan`: ADMIN menetapkan seorang pegawai sebagai petugas layanan
 * satker lewat form, melihatnya berstatus "Berlaku", lalu mengakhirinya.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

test("petugas-layanan: tetapkan lalu akhiri petugas satker", async ({ page }) => {
  const bukti = new Bukti("petugas-layanan");
  const [{ jumlah }] = await bukti.db<{ jumlah: number }>("01-sebelum", "SELECT count(*)::int AS jumlah FROM petugas_layanan");
  expect(jumlah).toBe(0);

  // ID pegawai demo seed (10000000-0000-0000-0000-00000000000N) bukan UUID RFC (versi 0) dan ditolak
  // validasi uuid() route; produksi memakai uuid v4. Prasyarat: beri satu pegawai demo UUID v4.
  await bukti.db("00-prasyarat-uuid", "UPDATE pegawai SET id = 'b1b1b1b1-b1b1-4b1b-8b1b-b1b1b1b1b1b1' WHERE id = '10000000-0000-0000-0000-000000000001' RETURNING id");

  await page.goto("/petugas-layanan");
  await expect(page.getByRole("heading", { name: "Petugas Layanan", level: 1 })).toBeVisible();
  await expect(page.getByText("Belum ada petugas layanan.").first()).toBeVisible();
  await bukti.layar(page, "02-kosong");

  await page.getByLabel("Satker", { exact: true }).selectOption({ label: "BPS Provinsi Kalimantan Utara" });
  await page.getByLabel("Pegawai", { exact: true }).selectOption({ label: "Aulia Rahman, S.ST., M.Si." });
  await page.getByLabel("Tanggal mulai").fill("2026-01-01");
  await page.getByRole("button", { name: "Tetapkan" }).click();
  await expect(page.getByText("Petugas layanan ditetapkan.")).toBeVisible();
  const baris = await bukti.db<{ tanggal_mulai: string; tanggal_selesai: string | null }>(
    "03-tertetapkan",
    "SELECT tanggal_mulai::text, tanggal_selesai::text FROM petugas_layanan",
  );
  expect(baris).toHaveLength(1);
  await expect(page.getByRole("cell", { name: "Berlaku", exact: true })).toBeVisible();
  await bukti.layar(page, "04-berlaku");

  await page.getByRole("button", { name: /^Akhiri penetapan/ }).click();
  await page.getByLabel(/^Tanggal selesai Aulia/).fill("2026-06-30");
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByRole("cell", { name: "Berakhir", exact: true })).toBeVisible();
  const [akhir] = await bukti.db<{ tanggal_selesai: string }>("05-diakhiri", "SELECT tanggal_selesai::text FROM petugas_layanan");
  expect(akhir.tanggal_selesai).toBe("2026-06-30");
  await bukti.layar(page, "06-berakhir");
});
