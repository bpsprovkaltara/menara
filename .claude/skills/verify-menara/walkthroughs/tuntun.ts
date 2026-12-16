/**
 * Pembantu walkthrough: kursor terlihat, caption, gerak mouse mulus, jeda tetap.
 *
 * Dipasang lewat `addInitScript`, jadi kursor dan caption ada di setiap dokumen sejak
 * frame pertama dan posisinya dipulihkan dari sessionStorage setelah navigasi. Memasang
 * ulang lewat `evaluate` setelah `goto` membuat kursor melompat ke (0,0) dan berkedip.
 * Overlay ditempel ke <html>, bukan <body>, supaya hidrasi React tidak menyentuhnya.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";

export const LEBAR = 1280;
export const TINGGI = 720;

const INIT = String.raw`(() => {
  const K = "__tuntun";
  const baca = () => { try { return JSON.parse(sessionStorage.getItem(K) || "{}"); } catch { return {}; } };
  const simpan = (o) => sessionStorage.setItem(K, JSON.stringify({ ...baca(), ...o }));
  let kursor, kapsyen;
  const pasang = () => {
    if (document.getElementById("tuntun")) return;
    const wadah = document.createElement("div");
    wadah.id = "tuntun";
    wadah.innerHTML =
      '<style>' +
      '#tuntun{position:fixed;inset:0;z-index:2147483647;pointer-events:none}' +
      '#tuntun-k{position:absolute;left:0;top:0;width:28px;height:28px;margin:-3px 0 0 -4px;filter:drop-shadow(1px 2px 2px rgba(0,0,0,.35));will-change:transform}' +
      '#tuntun-r{position:absolute;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #2563eb;opacity:0}' +
      '#tuntun-r.klik{animation:tuntun-r .5s ease-out}' +
      '@keyframes tuntun-r{from{opacity:.9;transform:scale(.3)}to{opacity:0;transform:scale(1.3)}}' +
      '#tuntun-c{position:absolute;left:50%;bottom:28px;transform:translateX(-50%);max-width:980px;padding:12px 22px;border-radius:12px;background:rgba(15,23,42,.9);color:#fff;font:600 20px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;opacity:0;transition:opacity .25s}' +
      '#tuntun-c.ada{opacity:1}' +
      '</style>' +
      '<div id="tuntun-r"></div>' +
      '<svg id="tuntun-k" viewBox="0 0 24 24" fill="none"><path d="M5 3L19 12L12 13L9 20L5 3Z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg>' +
      '<div id="tuntun-c"></div>';
    document.documentElement.appendChild(wadah);
    kursor = wadah.querySelector("#tuntun-k");
    kapsyen = wadah.querySelector("#tuntun-c");
    const s = baca();
    pindah(s.x ?? 640, s.y ?? 360);
    window.__tuntunKapsyen(s.teks || "");
  };
  const pindah = (x, y) => {
    kursor.style.transform = "translate(" + x + "px," + y + "px)";
    const r = document.getElementById("tuntun-r");
    r.style.left = x + "px"; r.style.top = y + "px";
  };
  window.__tuntunKapsyen = (teks) => {
    simpan({ teks });
    if (!kapsyen) return;
    kapsyen.textContent = teks;
    kapsyen.classList.toggle("ada", !!teks);
  };
  addEventListener("mousemove", (e) => { if (kursor) { pindah(e.clientX, e.clientY); simpan({ x: e.clientX, y: e.clientY }); } }, true);
  addEventListener("mousedown", () => {
    const r = document.getElementById("tuntun-r");
    if (!r) return;
    r.classList.remove("klik"); void r.offsetWidth; r.classList.add("klik");
  }, true);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pasang);
  else pasang();
})();`;

export interface Rekaman {
  page: Page;
  /** Menutup konteks dan menyimpan video ke `<dir>/<nama>.webm`. */
  selesai: () => Promise<string>;
}

/** Konteks baru dengan rekaman video; viewport dan ukuran video sama persis (tanpa letterbox). */
export async function rekam(
  browser: Browser,
  opsi: { baseURL: string; storageState: string; dir: string; nama: string },
): Promise<Rekaman> {
  mkdirSync(opsi.dir, { recursive: true });
  const context = await browser.newContext({
    baseURL: opsi.baseURL,
    storageState: opsi.storageState,
    viewport: { width: LEBAR, height: TINGGI },
    deviceScaleFactor: 1,
    recordVideo: { dir: path.join(opsi.dir, ".mentah"), size: { width: LEBAR, height: TINGGI } },
    acceptDownloads: true,
  });
  await context.addInitScript(INIT);
  const page = await context.newPage();
  const posisi = { x: LEBAR / 2, y: TINGGI / 2 };
  posisiPer.set(page, posisi);
  return {
    page,
    selesai: async () => {
      const tujuan = path.join(opsi.dir, `${opsi.nama}.webm`);
      const video = page.video();
      await context.close();
      await video!.saveAs(tujuan);
      return tujuan;
    },
  };
}

const posisiPer = new WeakMap<Page, { x: number; y: number }>();

export const jeda = (page: Page, ms: number) => page.waitForTimeout(ms);

/** Caption di bawah layar; kosong menghapusnya. Bertahan melewati navigasi. */
export async function kapsyen(page: Page, teks: string, tahan = 1800) {
  await page.evaluate((t) => (window as unknown as { __tuntunKapsyen(t: string): void }).__tuntunKapsyen(t), teks);
  if (teks) await jeda(page, tahan);
}

/** Tunggu halaman tenang (RSC selesai) lalu tahan sebentar agar viewer sempat membaca. */
export async function tenang(page: Page, tahan = 1200) {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  await jeda(page, tahan);
}

/** Gerakkan kursor ke tengah elemen dengan lintasan mulus, tanpa melompat. */
export async function gerak(page: Page, el: Locator) {
  await el.scrollIntoViewIfNeeded();
  await jeda(page, 250);
  const kotak = await el.boundingBox();
  if (!kotak) return;
  const dari = posisiPer.get(page)!;
  const ke = { x: kotak.x + kotak.width / 2, y: kotak.y + kotak.height / 2 };
  const jarak = Math.hypot(ke.x - dari.x, ke.y - dari.y);
  await page.mouse.move(ke.x, ke.y, { steps: Math.max(20, Math.round(jarak / 10)) });
  posisiPer.set(page, ke);
  await jeda(page, 350);
}

export async function klik(page: Page, el: Locator, sesudah = 1000) {
  await gerak(page, el);
  await el.click();
  await jeda(page, sesudah);
}

export async function ketik(page: Page, el: Locator, teks: string) {
  await klik(page, el, 300);
  await el.fill("");
  await el.pressSequentially(teks, { delay: 80 });
  await jeda(page, 700);
}

/** Gulir mulus ke `y` di elemen yang menggulir (AppShell menggulir <main>, bukan window). */
export async function gulir(page: Page, y: number) {
  await page.evaluate((top) => {
    const main = document.querySelector("main");
    (main ?? document.scrollingElement)?.scrollTo({ top, behavior: "smooth" });
  }, y);
  await jeda(page, 1500);
}
