/**
 * Sementara (cabang mockup, tidak untuk di-merge): potret modul Perencanaan
 * apa adanya + render mockup usulan alur, untuk ditinjau Fachri.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { test, type Page } from "@playwright/test";
import { berkasStatus } from "./langkah";

const KELUARAN = path.resolve(process.env.POTRET_DIR ?? "potret-perencanaan");
mkdirSync(KELUARAN, { recursive: true });

test.use({ viewport: { width: 1440, height: 900 } });

async function potret(page: Page, nama: string, fullPage = false): Promise<void> {
  await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(KELUARAN, `${nama}.jpg`), type: "jpeg", quality: 78, fullPage });
}

const HALAMAN_ADMIN = [
  ["/perencanaan", "01-ringkasan"],
  ["/perencanaan/peta-jabatan", "02-peta-jabatan"],
  ["/perencanaan/penempatan", "03-penempatan"],
  ["/perencanaan/antrean", "04-belum-ditempatkan"],
  ["/perencanaan/jabatan", "05-katalog-jabatan"],
  ["/perencanaan/rencana", "06-rencana"],
  ["/perencanaan/proyeksi", "07-proyeksi"],
  ["/perencanaan/pemetaan-nama", "08-pemetaan-nama"],
] as const;

test.describe("sekarang: admin", () => {
  test.use({ storageState: berkasStatus("admin@test.local") });
  for (const [url, nama] of HALAMAN_ADMIN) {
    test(`potret ${url}`, async ({ page }) => {
      await page.goto(url);
      await potret(page, nama);
    });
  }
});

test.describe("sekarang: kepala", () => {
  test.use({ storageState: berkasStatus("kepala@test.local") });
  test("potret sidebar kepala", async ({ page }) => {
    test.setTimeout(90_000);
    await page.goto("/perencanaan/proyeksi");
    await potret(page, "09-kepala-proyeksi");
    await page.goto("/kepala/abk");
    await potret(page, "10-kepala-kondisi-abk");
    await page.goto("/perencanaan/penempatan");
    await potret(page, "11-kepala-buka-penempatan");
  });
});

const MOCKUP = [
  "a1-formasi-penempatan",
  "a2-rencana-proyeksi",
  "a3-referensi-abk",
  "b1-tab-gabungan",
  "c1-hub-langkah",
  "a4-kepala-kondisi",
];

test.describe("mockup usulan", () => {
  for (const nama of MOCKUP) {
    test(`render ${nama}`, async ({ page }) => {
      await page.goto(`file://${path.resolve(__dirname, "mockup-perencanaan", `${nama}.html`)}`);
      await potret(page, `m-${nama}`);
    });
  }
});
