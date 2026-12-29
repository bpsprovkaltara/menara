/**
 * PROTOTIPE (cabang proto/landing-grafik-kursi): gambar tiga alternatif grafik kursi proyeksi dan
 * pengukuran beban gerak halaman depan. Bukan bagian suite; tidak untuk di-merge.
 */
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const FOLDER = path.join("test-results", "proto-landing");
const GRAFIK = ["asli", "jendela", "kursi", "bilah"] as const;

async function tahan(ms: number): Promise<void> {
  await new Promise((selesai) => setTimeout(selesai, ms));
}

function bagianTerencana(page: Page) {
  return page.locator("section", { has: page.getByRole("heading", { level: 2, name: "Terencana", exact: true }) });
}

async function keBagian(page: Page) {
  const bagian = bagianTerencana(page);
  await bagian.evaluate((node) => window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY, behavior: "instant" }));
  await page.evaluate(() => window.scrollBy({ top: 420, behavior: "instant" }));
  await tahan(2_600);
  return bagian;
}

test.use({ storageState: { cookies: [], origins: [] } });

for (const [kode, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["sempit", { width: 390, height: 844 }],
] as const) {
  test.describe(`alternatif grafik ${kode}`, () => {
    test.use({ viewport });
    for (const grafik of GRAFIK) {
      test(grafik, async ({ page }) => {
        await page.goto(grafik === "asli" ? "/" : `/?grafik=${grafik}`);
        const bagian = await keBagian(page);
        await bagian.screenshot({ path: path.join(FOLDER, `${grafik}-${kode}.png`), animations: "allow" });
        const tahun = page.getByRole("button", { name: "2030", exact: true });
        await tahun.click();
        await expect(tahun).toHaveAttribute("aria-pressed", "true");
        await tahan(1_400);
        await bagian.screenshot({ path: path.join(FOLDER, `${grafik}-${kode}-2030.png`), animations: "allow" });
      });
    }
  });
}

/** Menggulir seluruh halaman dengan roda tetikus, sambil mencatat jarak antar-bingkai dan tugas panjang. */
async function ukur(page: Page, label: string, reduce: boolean) {
  if (reduce) await page.emulateMedia({ reducedMotion: "reduce" });
  let script = 0;
  page.on("response", async (response) => {
    if (response.request().resourceType() !== "script") return;
    try {
      script += (await response.body()).length;
    } catch {
      /* tanggapan tanpa isi */
    }
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Masuk ke Menara" }).first().locator("..")).toHaveCSS("opacity", "1");
  await tahan(1_500);
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __long: number[] };
    w.__frames = [];
    w.__long = [];
    let last = performance.now();
    const loop = (now: number) => {
      w.__frames.push(now - last);
      last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => w.__long.push(entry.duration))).observe({ type: "longtask" });
  });
  const before = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((metric) => [metric.name, metric.value]));
  await page.mouse.move(640, 360);
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 120) {
    await page.mouse.wheel(0, 120);
    await tahan(60);
  }
  await tahan(2_000);
  const after = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((metric) => [metric.name, metric.value]));
  const { frames, long } = await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __long: number[] };
    return { frames: w.__frames.slice(1), long: w.__long };
  });
  const sorted = [...frames].sort((a, b) => a - b);
  const diff = (key: string) => Math.round(((after[key] ?? 0) - (before[key] ?? 0)) * 1000) / 1000;
  const hasil = {
    label,
    frames: frames.length,
    p50: Math.round(sorted[Math.floor(sorted.length * 0.5)]),
    p95: Math.round(sorted[Math.floor(sorted.length * 0.95)]),
    over50ms: frames.filter((frame) => frame > 50).length,
    longTasks: long.length,
    longTaskMs: Math.round(long.reduce((sum, value) => sum + value, 0)),
    scriptSec: diff("ScriptDuration"),
    layoutSec: diff("LayoutDuration"),
    styleSec: diff("RecalcStyleDuration"),
    taskSec: diff("TaskDuration"),
    layouts: diff("LayoutCount"),
    jsHeapMB: Math.round((after.JSHeapUsedSize ?? 0) / 1e5) / 10,
    scriptKB: Math.round(script / 1024),
  };
  console.log(`PERF ${JSON.stringify(hasil)}`);
  return hasil;
}

test.describe("beban gerak tanpa WebGL (CPU 4x lebih lambat)", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  // Tanpa kanvas WebGL: halaman memakai gambar diam sungai, sehingga yang terukur hanya gerak Motion.
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const asli = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type.startsWith("webgl") || type === "experimental-webgl") return null;
        return (asli as (...args: unknown[]) => RenderingContext | null).call(this, type, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
  });

  test("gerak penuh", async ({ page }) => {
    test.setTimeout(180_000);
    expect((await ukur(page, "tanpa-webgl gerak", false)).frames).toBeGreaterThan(0);
  });

  test("gerak dikurangi", async ({ page }) => {
    test.setTimeout(180_000);
    expect((await ukur(page, "tanpa-webgl dikurangi", true)).frames).toBeGreaterThan(0);
  });
});

test.describe("beban dengan sungai WebGL (CPU 4x lebih lambat)", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("gerak penuh", async ({ page }) => {
    test.setTimeout(180_000);
    expect((await ukur(page, "webgl gerak", false)).frames).toBeGreaterThan(0);
  });
});
