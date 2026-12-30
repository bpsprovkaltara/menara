/**
 * E2E Playwright: Chromium headless terhadap `next start` di port bebas
 * dengan DB uji per run (lihat docs/testing.md).
 * `E2E_BASE_URL` menggantinya dengan server luar (mis. image produksi di CI):
 * tanpa webServer, tanpa DB lokal.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";
import {
  muatEnvTest,
  namaDatabaseUji,
  slugWorktree,
  urlDatabase,
  urlServerUji,
} from "./tests/helpers/database-uji";

function portBebas(): string {
  return execFileSync(process.execPath, [
    "-e",
    "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})",
  ])
    .toString()
    .trim();
}

function serverLokal(): { baseURL: string; webServer: PlaywrightTestConfig["webServer"] } {
  muatEnvTest();
  const server = urlServerUji();
  if (!server) {
    throw new Error("E2E butuh TEST_DATABASE_URL (env atau .env.test); lihat docs/testing.md.");
  }
  const runId = process.env.TEST_RUN_ID;
  if (!runId) throw new Error("TEST_RUN_ID kosong");
  const databaseUrl = urlDatabase(server, namaDatabaseUji(slugWorktree(), "_e2e", runId).run);
  process.env.E2E_DATABASE_URL = databaseUrl;

  // Port dipilih sekali di proses utama; worker mewarisi lewat env.
  process.env.E2E_PORT ??= portBebas();
  process.env.E2E_SSO_PORT ??= portBebas();
  const baseURL = `http://127.0.0.1:${process.env.E2E_PORT}`;
  const build = process.env.E2E_SKIP_BUILD === "1" ? "" : "bash e2e/zz-bangun.sh && ";
  const env = {
    DATABASE_URL: databaseUrl,
    NEXTAUTH_URL: baseURL,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ?? randomBytes(32).toString("base64"),
    AUTH_TRUST_HOST: "true",
    INTERNAL_API_KEY: process.env.INTERNAL_API_KEY ?? randomBytes(16).toString("hex"),
    TEST_RUN_ID: runId,
  };
  const opsi = { reuseExistingServer: false, timeout: 600_000, stdout: "pipe" as const };
  const utama = {
    ...opsi,
    command: `bun e2e/siapkan-db.ts && ${build}bun --bun next start -H 127.0.0.1 -p ${process.env.E2E_PORT}`,
    url: `${baseURL}/login`,
    env,
  };
  // Dijalankan berurutan: server SSO memakai build dan DB yang disiapkan server pertama.
  const sso = {
    ...opsi,
    command: "bun e2e/sso-server.ts",
    url: `http://127.0.0.1:${process.env.E2E_SSO_PORT}/login?local=1`,
    // Bukan 127.0.0.1: Next.js mengubahnya menjadi localhost, sehingga alamat balik OIDC tidak cocok.
    env: { ...env, NEXTAUTH_URL: `http://localhost:${process.env.E2E_SSO_PORT}` },
  };
  return { baseURL, webServer: tanpaSso ? utama : [utama, sso] };
}

process.env.TEST_RUN_ID ??= randomBytes(8).toString("hex");
if (!/^[a-f0-9]{16}$/.test(process.env.TEST_RUN_ID)) throw new Error("TEST_RUN_ID tidak valid");
const luar = process.env.E2E_BASE_URL;
const referenceOnly = process.env.E2E_REFERENCE_ONLY === "1";
// Screenshot review halaman ringkasan dan rekaman gerak halaman depan (workflow ui-screenshots.yml); di luar suite biasa.
const screenshotsOnly = process.env.E2E_SCREENSHOTS === "1";
const tanpaSso = referenceOnly || screenshotsOnly;
const { baseURL, webServer } = luar ? { baseURL: luar, webServer: undefined } : serverLokal();
const SPEC_SCREENSHOT = /(?:ringkasan-screenshot|motion-recording-landing|zz-huruf)\.spec\.ts$/;
const DI_LUAR_SUITE = /(?:pemetaan-abk|import-ui-cutover|ringkasan-screenshot|motion-recording-landing)\.spec\.ts$/;

export default defineConfig({
  testDir: "e2e",
  testIgnore: tanpaSso ? undefined : luar ? [DI_LUAR_SUITE, /accounts-sso\.spec\.ts$/] : DI_LUAR_SUITE,
  forbidOnly: !!process.env.CI,
  // Lulus setelah retry tetap gagal di CI; retry 1 hanya untuk merekam trace (TESTING.md §5).
  failOnFlakyTests: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // PW_WORKERS adalah anggaran mesin (TESTING.md §5e); jangan kembali ke default Playwright.
  workers: referenceOnly || process.env.CI ? 1 : Number(process.env.PW_WORKERS ?? 2),
  // Run yang macet harus melepas browser slot. Mencakup build dan seed di webServer.
  globalTimeout: 45 * 60_000,
  outputDir: path.join("test-results", process.env.TEST_RUN_ID),
  reporter: process.env.CI ? [["list"], ["html", { open: "never", outputFolder: path.join("playwright-report", process.env.TEST_RUN_ID) }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /\.setup\.ts$/ },
    {
      name: "chromium",
      testMatch: referenceOnly
        ? /(?:pemetaan-abk|import-ui-cutover)\.spec\.ts$/
        : screenshotsOnly
          ? SPEC_SCREENSHOT
          : /\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer,
  globalTeardown: "./e2e/bersihkan-db.ts",
});
