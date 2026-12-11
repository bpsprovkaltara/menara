/**
 * Bukti verifikasi di `test-results/verify/<feature-id>/`: screenshot, ARIA
 * snapshot, `run.json` (commit, build, URL), dan hasil query DB untuk efek
 * samping. Cleanup tidak menghapus folder ini.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { Client } from "pg";

const ROOT = path.resolve(__dirname, "../../../..");
const state = () =>
  JSON.parse(readFileSync(path.join(ROOT, ".claude/verify-run/state.json"), "utf8")) as {
    baseURL: string;
    databaseUrl: string;
    buildId: string;
  };

export class Bukti {
  readonly dir: string;

  constructor(readonly fitur: string) {
    this.dir = path.join(ROOT, "test-results/verify", fitur);
    // Bukti lama fitur ini tidak boleh tercampur dengan run sekarang.
    rmSync(this.dir, { recursive: true, force: true });
    mkdirSync(this.dir, { recursive: true });
    const { baseURL, buildId } = state();
    const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
    this.tulis("run.json", { fitur, commit, buildId, baseURL, waktu: new Date().toISOString() });
  }

  tulis(nama: string, isi: unknown): void {
    writeFileSync(path.join(this.dir, nama), typeof isi === "string" ? isi : `${JSON.stringify(isi, null, 2)}\n`);
  }

  /**
   * Screenshot halaman penuh plus ARIA snapshot dari `wilayah` (default `main`).
   * `rahasia`: nilai yang disamarkan di kedua berkas (mis. API key).
   */
  async layar(page: Page, langkah: string, wilayah?: Locator, rahasia: { nilai: string; lokasi: Locator }[] = []): Promise<void> {
    // AppShell menggulir di dalam <main> (h-dvh + overflow-y-auto), jadi `fullPage` saja memotong
    // isi di bawah viewport. Tinggikan viewport sampai <main> tidak lagi menggulir, lalu kembalikan.
    const asal = page.viewportSize();
    const tinggi = await page.evaluate(() => {
      const main = document.querySelector("main");
      if (!main) return 0;
      return Math.ceil(main.getBoundingClientRect().top + main.scrollHeight + (window.innerHeight - main.getBoundingClientRect().bottom));
    });
    if (asal && tinggi > asal.height) await page.setViewportSize({ width: asal.width, height: tinggi });
    try {
      await page.screenshot({
        path: path.join(this.dir, `${langkah}.png`),
        fullPage: true,
        mask: rahasia.map((r) => r.lokasi),
      });
    } finally {
      if (asal && tinggi > asal.height) await page.setViewportSize(asal);
    }
    let aria = await (wilayah ?? page.locator("main")).ariaSnapshot();
    for (const { nilai } of rahasia) aria = aria.replaceAll(nilai, "<disamarkan>");
    this.tulis(`${langkah}.aria.yml`, aria);
  }

  /** Query baca-saja ke DB instance verifikasi; hasil disimpan sebagai bukti efek samping. */
  async db<T extends Record<string, unknown>>(langkah: string, sql: string, params: unknown[] = []): Promise<T[]> {
    const client = new Client({ connectionString: state().databaseUrl });
    await client.connect();
    try {
      const { rows } = await client.query(sql, params);
      this.tulis(`${langkah}.db.json`, { sql, params, rows });
      return rows as T[];
    } finally {
      await client.end();
    }
  }
}

/**
 * Query tulis tanpa bukti, untuk memulihkan residu fixture di akhir journey supaya
 * journey lain pada instance yang sama (mis. `petugas-layanan` yang menuntut nol petugas,
 * `pegawai` yang menghitung pegawai per satker) tidak terpengaruh urutan.
 */
export async function pulihkan(sql: string, params: unknown[] = []): Promise<void> {
  const client = new Client({ connectionString: state().databaseUrl });
  await client.connect();
  try {
    await client.query(sql, params);
  } finally {
    await client.end();
  }
}

/** Query baca-saja tanpa bukti, untuk walkthrough yang hanya perlu mencari id fixture. */
export async function tanya<T extends Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const client = new Client({ connectionString: state().databaseUrl });
  await client.connect();
  try {
    return (await client.query(sql, params)).rows as T[];
  } finally {
    await client.end();
  }
}
