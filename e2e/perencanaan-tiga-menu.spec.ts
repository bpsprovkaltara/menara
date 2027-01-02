/**
 * Perencanaan tiga menu (Kondisi Formasi → Formasi & Penempatan → Rencana &
 * Proyeksi) + Sistem › Referensi ABK: sidebar, tab saudara, mode ubah
 * penempatan, dan tampilan KEPALA. Potret disimpan untuk tinjauan UI.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { berkasStatus, kueri } from "./langkah";

const KELUARAN = path.resolve(process.env.POTRET_DIR ?? "potret-perencanaan");

test.use({ viewport: { width: 1440, height: 900 } });

async function potret(page: Page, nama: string): Promise<void> {
  mkdirSync(KELUARAN, { recursive: true });
  await page.screenshot({ path: path.join(KELUARAN, `${nama}.jpg`), type: "jpeg", quality: 78 });
}

test.describe("ADMIN", () => {
  test.use({ storageState: berkasStatus("admin@test.local") });

  test("tiga menu sesuai urutan kerja, tab saudara, dan mode ubah penempatan", async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto("/perencanaan");
    const sidebar = page.locator("aside").first();
    const menu = ["Kondisi Formasi", "Formasi & Penempatan", "Rencana & Proyeksi"];
    for (const label of menu) {
      await expect(sidebar.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    for (const lama of ["Peta Jabatan", "Penempatan", "Belum Ditempatkan", "Katalog Jabatan", "Rencana", "Proyeksi"]) {
      await expect(sidebar.getByRole("link", { name: lama, exact: true })).toHaveCount(0);
    }
    await expect(sidebar.getByRole("link", { name: "Kondisi Formasi", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("main").getByRole("link", { name: "Referensi ABK", exact: true })).toBeVisible();
    await potret(page, "01-kondisi-formasi");

    await sidebar.getByRole("link", { name: "Formasi & Penempatan", exact: true }).click();
    await expect(page).toHaveURL(/\/perencanaan\/peta-jabatan/);
    const tabs = page.getByRole("navigation", { name: "Formasi dan penempatan" });
    await expect(tabs.getByRole("link", { name: "Kursi per satker" })).toHaveAttribute("aria-current", "page");
    await potret(page, "02-formasi-kursi");

    await page.getByRole("link", { name: /^(Ubah penempatan|Tempatkan \d+ pegawai)$/ }).click();
    await expect(page).toHaveURL(/\/perencanaan\/penempatan\?satkerId=/);
    await expect(sidebar.getByRole("link", { name: "Formasi & Penempatan", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(tabs.getByRole("link", { name: "Kursi per satker" })).toHaveAttribute("aria-current", "page");
    await potret(page, "03-formasi-ubah-penempatan");
    await page.getByRole("link", { name: "Selesai, kembali ke kursi" }).click();
    await expect(page).toHaveURL(/\/perencanaan\/peta-jabatan\?satkerId=/);

    await tabs.getByRole("link", { name: "Belum ditempatkan · semua satker" }).click();
    await expect(page).toHaveURL(/\/perencanaan\/antrean$/);
    await expect(sidebar.getByRole("link", { name: "Formasi & Penempatan", exact: true })).toHaveAttribute("aria-current", "page");
    await potret(page, "04-formasi-belum-ditempatkan");

    await sidebar.getByRole("link", { name: "Rencana & Proyeksi", exact: true }).click();
    await expect(page).toHaveURL(/\/perencanaan\/rencana\//);
    const tabRencana = page.getByRole("navigation", { name: "Rencana dan proyeksi" });
    await expect(tabRencana.getByRole("link", { name: "Rencana", exact: true })).toHaveAttribute("aria-current", "page");
    await potret(page, "05-rencana");
    await tabRencana.getByRole("link", { name: "Proyeksi per tahun" }).click();
    await expect(page).toHaveURL(/\/perencanaan\/proyeksi$/);
    await expect(sidebar.getByRole("link", { name: "Rencana & Proyeksi", exact: true })).toHaveAttribute("aria-current", "page");
    await potret(page, "06-proyeksi");

    await sidebar.getByRole("link", { name: "Referensi ABK", exact: true }).click();
    await expect(page).toHaveURL(/\/perencanaan\/jabatan$/);
    await expect(page.getByRole("button", { name: "Import ABK", exact: true })).toBeVisible();
    await potret(page, "07-referensi-katalog");
    await page.getByRole("navigation", { name: "Referensi ABK" }).getByRole("link", { name: "Pemetaan nama ABK" }).click();
    await expect(page).toHaveURL(/\/perencanaan\/pemetaan-nama$/);
    await expect(sidebar.getByRole("link", { name: "Referensi ABK", exact: true })).toHaveAttribute("aria-current", "page");
    await potret(page, "08-referensi-pemetaan-nama");
  });
});

test.describe("KEPALA", () => {
  test.use({ storageState: berkasStatus("kepala@test.local") });

  test("dua menu, Kondisi ABK digabung, daftar belum ditempatkan baca saja", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/kepala/abk");
    const sidebar = page.locator("aside").first();
    await expect(sidebar.getByRole("link", { name: "Kondisi Formasi", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(sidebar.getByRole("link", { name: "Rencana & Proyeksi", exact: true })).toBeVisible();
    await expect(sidebar.getByRole("link", { name: "Kondisi ABK", exact: true })).toHaveCount(0);
    await expect(sidebar.getByRole("link", { name: "Formasi & Penempatan", exact: true })).toHaveCount(0);
    await potret(page, "09-kepala-kondisi");

    await page.getByRole("link", { name: "Lihat pegawai belum ditempatkan" }).click();
    await expect(page).toHaveURL(/\/perencanaan\/antrean$/);
    await expect(sidebar.getByRole("link", { name: "Kondisi Formasi", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: /Buka papan penempatan|Buka katalog/ })).toHaveCount(0);
    await potret(page, "10-kepala-belum-ditempatkan");
  });

  test("Kondisi Formasi: kebutuhan satker sesuai tahun yang dipilih", async ({ page }) => {
    const perTahun = await kueri<{ tahun: number; kebutuhan: number }>(
      `SELECT k.tahun, sum(k.kebutuhan)::int AS kebutuhan FROM kebutuhan_pegawai k
         JOIN formasi_jabatan f ON f.id = k.formasi_jabatan_id JOIN unit_kerja u ON u.id = f.satker_id
       WHERE u.kode_bps = '6500' AND f.deleted_at IS NULL GROUP BY k.tahun ORDER BY k.tahun`,
    );
    expect(perTahun.length).toBeGreaterThan(1);

    await page.goto("/kepala/abk");
    const pilihan = page.getByRole("group", { name: "Tahun kebutuhan" });
    for (const { tahun, kebutuhan } of perTahun) {
      await pilihan.getByRole("link", { name: String(tahun), exact: true }).click();
      await expect(page).toHaveURL((url) => url.searchParams.get("tahun") === String(tahun));
      await expect(page.getByText(`Kondisi formasi · ${tahun}`)).toBeVisible();
      const baris = page.getByRole("row", { name: /BPS Provinsi Kalimantan Utara/ });
      await expect(baris.getByRole("cell").nth(1)).toHaveText(String(kebutuhan));
    }
  });
});
