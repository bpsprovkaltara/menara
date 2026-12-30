/* eslint-disable -- pemeriksaan sementara, berkas ini dihapus sebelum merge */
import { test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1440, height: 900 } });
for (const url of ["/login", "/"]) {
  test(`huruf ${url}`, async ({ page }) => {
    const gagal: string[] = [];
    page.on("response", (r) => { if (/\.(css|woff2)/.test(r.url())) gagal.push(`${r.status()} ${r.url().split("/").pop()}`); });
    page.on("requestfailed", (r) => gagal.push(`GAGAL ${r.url()}`));
    await page.goto(url);
    await new Promise((s) => setTimeout(s, 3000));
    const info = await page.evaluate(async () => {
      const h = getComputedStyle(document.documentElement);
      const p = document.querySelector("p")!;
      const css: string[] = [];
      for (const l of Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))) {
        const t = await (await fetch(l.href)).text();
        css.push(`${l.href.split("/").pop()} ${t.length} b`);
        for (const m of t.matchAll(/[^{}]*\{[^{}]*--font-(ibm-plex-sans|sans|body|fraunces)\s*:[^{}]*\}/g)) css.push("   " + m[0].slice(0, 100) + " ... " + (m[0].match(/--font-(?:ibm-plex-sans|sans|body|fraunces)\s*:[^;}]*/g) ?? []).join(" ; "));
        for (const m of t.matchAll(/@font-face\{[^}]*Plex Sans[^}]*\}/g)) css.push("   " + m[0].slice(0, 200));
      }
      return {
        kelas: document.documentElement.className,
        plex: h.getPropertyValue("--font-ibm-plex-sans"),
        sans: h.getPropertyValue("--font-sans"),
        body: getComputedStyle(document.body).fontFamily,
        p: getComputedStyle(p).fontFamily,
        muat: Array.from(document.fonts).map((f) => `${f.family}|${f.weight}|${f.status}`),
        css,
      };
    });
    console.log(["PERIKSA " + url, JSON.stringify(info, null, 1), ...gagal, "PERIKSA-SELESAI"].join("\n"));
    const gambar = (await page.screenshot({ type: "jpeg", quality: 60 })).toString("base64").match(/.{1,6000}/g) ?? [];
    console.log(gambar.map((b, i) => `SHOT huruf${url === "/" ? "-depan" : "-login"} ${i} ${b}`).join("\n"));
  });
}
