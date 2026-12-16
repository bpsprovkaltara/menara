/**
 * Fitur `rollout-ui`: semua halaman hasil rollout pola UI (kartu filter,
 * h1 sr-only, drawer) terbuka tanpa galat dengan peran yang berhak, tepat
 * satu h1, tanpa luapan horizontal halaman, di 1280px dan 390px.
 */
import { expect, test, type Page } from "@playwright/test";
import { Bukti } from "./bukti";

const PERAN: { akun: string; halaman: string[] }[] = [
  {
    akun: "admin",
    halaman: [
      "/kenaikan-pangkat",
      "/kenaikan-pangkat/periode",
      "/kenaikan-pangkat/usulan",
      "/perencanaan",
      "/perencanaan/antrean",
      "/perencanaan/jabatan",
      "/perencanaan/pemetaan-nama",
      "/mutasi",
      "/layanan",
      "/layanan/antrean",
      "/sistem/sinkronisasi-tim",
    ],
  },
  { akun: "superadmin", halaman: ["/sistem/pengguna", "/sistem/api-client", "/sistem/audit", "/sistem/kesehatan"] },
  { akun: "kepala", halaman: ["/kepala/pegawai", "/kepala/persetujuan", "/kepala/kandidat", "/kepala/abk"] },
  { akun: "pegawai", halaman: ["/saya"] },
];

async function periksa(page: Page, bukti: Bukti, url: string, langkah: string) {
  for (const [lebar, tinggi, sufiks] of [[1280, 720, "desktop"], [390, 844, "hp"]] as const) {
    await page.setViewportSize({ width: lebar, height: tinggi });
    const res = await page.goto(url);
    expect(res?.status(), url).toBeLessThan(400);
    await expect(page.locator("main").getByRole("heading", { level: 1 }), url).toHaveCount(1);
    // Halaman tidak boleh meluap ke samping (tabel lebar cukup bergulir di wadahnya).
    const luap = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(luap, `${url} ${sufiks}`).toBeLessThanOrEqual(1);
    await bukti.layar(page, `${langkah}-${sufiks}`);
  }
}

test("rollout-ui: halaman hasil rollout di desktop dan HP", async ({ browser, baseURL }) => {
  const bukti = new Bukti("rollout-ui");
  let n = 0;
  for (const { akun, halaman } of PERAN) {
    const konteks = await browser.newContext({ baseURL, storageState: `e2e/.auth/${akun}.json` });
    const page = await konteks.newPage();
    for (const url of halaman) {
      n += 1;
      const langkah = `${String(n).padStart(2, "0")}-${akun}${url.replaceAll("/", "-")}`;
      await periksa(page, bukti, url, langkah);
    }
    if (akun === "admin") {
      // Detail dari baris pertama daftar: pegawai dan profil mutasi.
      for (const [daftar, pola, nama] of [
        // Id pegawai berupa UUID; pola ini menyingkirkan tab seperti /pegawai/status-data.
        ["/pegawai", /^\/pegawai\/[0-9a-f-]{36}$/, "detail-pegawai"],
        ["/mutasi/pegawai", /^\/mutasi\/pegawai\/[0-9a-f-]{36}$/, "detail-mutasi"],
      ] as const) {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto(daftar);
        const href = await page
          .locator("main a[href]")
          .evaluateAll((as, p) => as.map((a) => a.getAttribute("href") ?? "").find((h) => new RegExp(p).test(h)), pola.source);
        expect(href, nama).toBeTruthy();
        n += 1;
        await periksa(page, bukti, href as string, `${String(n).padStart(2, "0")}-admin-${nama}`);
      }
    }
    await konteks.close();
  }
});
