/* eslint-disable -- pemeriksaan sementara, dihapus sebelum merge */
import { expect, test } from "@playwright/test";
import { berkasStatus } from "./langkah";

const kosong = { cookies: [], origins: [] };
const HALAMAN = [
  ["depan", "/", kosong],
  ["login", "/login", kosong],
  ["dashboard", "/dashboard", berkasStatus("admin@test.local")],
  ["unit-kerja", "/unit-kerja", berkasStatus("admin@test.local")],
  ["layanan", "/layanan", berkasStatus("admin@test.local")],
  ["pegawai", "/pegawai", berkasStatus("admin@test.local")],
] as const;
for (const [kode, url, status] of HALAMAN) {
  test.describe(kode, () => {
    test.use({ storageState: status as any, viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    test(`huruf ${kode}`, async ({ page }) => {
      const luar: string[] = [];
      page.on("request", (r) => { if (/google|gstatic/.test(r.url())) luar.push(r.url()); });
      const res = await page.goto(url);
      await page.waitForLoadState("networkidle"); await page.waitForTimeout(1500);
      await page.evaluate(() => document.fonts.ready.then(() => 0));
      const info = await page.evaluate(async () => {
        let css = "";
        for (const l of Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))) css += await (await fetch(l.href)).text();
        const kelas = [...document.documentElement.classList].filter((c) => c.startsWith("__variable_"));
        return { url: location.pathname, kelas, hilang: kelas.filter((c) => !css.includes("." + c + "{")), body: getComputedStyle(document.body).fontFamily };
      });
      // Font yang benar-benar dipakai Chromium per simpul teks.
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
      await cdp.send("DOM.getDocument", { depth: -1 });
      const { searchId, resultCount } = await cdp.send("DOM.performSearch", { query: "//body//*[text()[normalize-space()]]" });
      const hitung: Record<string, number> = {}; const contoh: Record<string, string> = {};
      if (resultCount) {
        const { nodeIds } = await cdp.send("DOM.getSearchResults", { searchId, fromIndex: 0, toIndex: resultCount });
        for (const nodeId of nodeIds) {
          const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId }).catch(() => ({ fonts: [] as any[] }));
          for (const f of fonts) {
            const k = `${f.familyName}|${f.isCustomFont ? "berkas" : "sistem"}`;
            hitung[k] = (hitung[k] ?? 0) + f.glyphCount;
            if (!f.isCustomFont && !contoh[k]) contoh[k] = (await cdp.send("DOM.getOuterHTML", { nodeId })).outerHTML.replace(/<[^>]*>/g, "").slice(0, 60);
          }
        }
      }
      console.log("HURUF " + JSON.stringify({ kode, status: res?.status(), ...info, luar, hitung, contoh }));
      const cetak = (nama: string, b: Buffer) => console.log((b.toString("base64").match(/.{1,6000}/g) ?? []).map((x, i) => `SHOT ${nama} ${i} ${x}`).join("\n"));
      const baru = await page.screenshot({ animations: "disabled" });
      cetak(kode, await page.screenshot({ type: "jpeg", quality: 82, animations: "disabled" }));
      const lama = await page.context().newPage();
      await lama.goto("http://127.0.0.1:4999" + url);
      await lama.waitForLoadState("networkidle"); await lama.waitForTimeout(1500);
      await lama.evaluate(() => document.fonts.ready.then(() => 0));
      const dulu = await lama.screenshot({ animations: "disabled" });
      const kotak = (p: typeof page) => p.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => v.toFixed(1)).join(","); }));
      const [k1, k2] = [await kotak(page), await kotak(lama)];
      const beda = k1.filter((v, i) => v !== k2[i]);
      console.log(`BANDING ${kode} piksel=${baru.equals(dulu) ? "identik" : "beda"} elemen=${k1.length}/${k2.length} posisiBeda=${beda.length} teksLama=${await lama.evaluate(() => document.body.innerText.length)} teksBaru=${await page.evaluate(() => document.body.innerText.length)} hurufLama=${await lama.evaluate(() => getComputedStyle(document.body).fontFamily)}`);
      if (!baru.equals(dulu)) cetak(kode + "-lama", await lama.screenshot({ type: "jpeg", quality: 82, animations: "disabled" }));
      expect(Object.keys(hitung).filter((k) => /Mono|Serif|Times/.test(k) && k.endsWith("|sistem"))).toEqual([]);
      expect(info.hilang).toEqual([]);
      expect(luar).toEqual([]);
      expect(hitung["IBM Plex Sans|berkas"] ?? 0).toBeGreaterThan(50);
    });
  });
}
