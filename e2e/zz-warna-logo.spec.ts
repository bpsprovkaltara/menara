/* eslint-disable -- potret sementara, berkas ini dihapus sebelum PR ditinjau */
/** SEMENTARA: potret logo dalam beberapa warna di halaman asli; dihapus sebelum PR ditinjau. */
import { readFileSync } from "node:fs";
import { test, type Page } from "@playwright/test";
import { berkasStatus } from "./langkah";

const WARNA = {
  kini: ["240,168,0", "240,168,0"],
  terakota: ["154,52,18", "242,163,91"],
  jingga: ["194,87,31", "238,143,78"],
  tembaga: ["166,99,20", "226,160,60"],
} as const;

async function warnai(page: Page, [terang, gelap]: readonly [string, string]) {
  await page.route(/\/logos\/menara_.*\.svg/, (route) => {
    const nama = new URL(route.request().url()).pathname;
    const isi = readFileSync(`public${nama}`, "utf8").replaceAll(/rgb\((154,52,18|242,163,91)\)/g, `rgb(${nama.includes("latar_gelap") ? gelap : terang})`);
    return route.fulfill({ contentType: "image/svg+xml", body: isi });
  });
}

async function cetak(page: Page, nama: string) {
  const gambar = (await page.screenshot({ type: "jpeg", quality: 84, animations: "allow" })).toString("base64");
  const baris = gambar.match(/.{1,6000}/g) ?? [];
  console.log([`SHOT-BEGIN ${nama} ${baris.length}`, ...baris.map((b, i) => `SHOT ${nama} ${i} ${b}`), `SHOT-END ${nama}`].join("\n"));
}

function tahan(ms: number): Promise<void> {
  return new Promise((selesai) => setTimeout(selesai, ms));
}

const LAYAR = [
  { kode: "laptop", viewport: { width: 1440, height: 900 } },
  { kode: "ponsel", viewport: { width: 390, height: 844 } },
] as const;

for (const { kode, viewport } of LAYAR) {
  test.describe(kode, () => {
    for (const [warna, pasangan] of Object.entries(WARNA)) {
      test(`tamu ${warna}`, async ({ browser }) => {
        test.setTimeout(90_000);
        const konteks = await browser.newContext({ viewport, deviceScaleFactor: kode === "ponsel" ? 2 : 1, storageState: { cookies: [], origins: [] } });
        const page = await konteks.newPage();
        await warnai(page, pasangan);
        await page.goto("/login");
        await tahan(1_500);
        await cetak(page, `${warna}-login-${kode}`);
        await page.goto("/");
        await tahan(3_500);
        await cetak(page, `${warna}-depan-${kode}`);
        if (warna === "terakota") {
          await page.getByRole("heading", { level: 2, name: "Diubah sekali di Menara, sama di mana-mana." }).evaluate((n) => window.scrollTo({ top: n.getBoundingClientRect().top + window.scrollY - 48, behavior: "instant" }));
          await tahan(3_500);
          await cetak(page, `${warna}-sinkron-${kode}`);
        }
        await konteks.close();
      });
      if (kode === "laptop") {
        test(`menu ${warna}`, async ({ browser, baseURL }) => {
          test.setTimeout(90_000);
          const konteks = await browser.newContext({ viewport, storageState: berkasStatus("superadmin@test.local") });
          const page = await konteks.newPage();
          await warnai(page, pasangan);
          await page.goto("/perencanaan");
          await tahan(2_500);
          await cetak(page, `${warna}-menu-${kode}`);
          if (warna === "terakota" && baseURL) {
            await konteks.addCookies([{ name: "menara.sidebarCollapsed.v1", value: "true", url: baseURL }]);
            await page.reload();
            await tahan(2_000);
            await cetak(page, `${warna}-menukecil-${kode}`);
          }
          await konteks.close();
        });
      }
    }
  });
}
