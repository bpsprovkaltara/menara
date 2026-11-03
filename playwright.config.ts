/**
 * E2E Playwright: Chromium headless terhadap `next start` di port bebas
 * dengan DB uji `menara_<slug>_e2e_test` (lihat docs/testing.md).
 * `E2E_BASE_URL` menggantinya dengan server luar (mis. image produksi di CI):
 * tanpa webServer, tanpa DB lokal.
 */
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";
import {
  muatEnvTest,
  namaDatabaseUji,
  slugWorktree,
  urlDatabase,
  urlServerUji,
} from "./tests/helpers/database-uji";

function serverLokal(): { baseURL: string; webServer: PlaywrightTestConfig["webServer"] } {
  muatEnvTest();
  const server = urlServerUji();
  if (!server) {
    throw new Error("E2E butuh TEST_DATABASE_URL (env atau .env.test); lihat docs/testing.md.");
  }
  const databaseUrl = urlDatabase(server, namaDatabaseUji(slugWorktree(), "_e2e").run);

  // Port dipilih sekali di proses utama; worker mewarisi lewat env.
  process.env.E2E_PORT ??= execFileSync(process.execPath, [
    "-e",
    "const s=require('net').createServer().listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})",
  ])
    .toString()
    .trim();
  const baseURL = `http://127.0.0.1:${process.env.E2E_PORT}`;
  const build = process.env.E2E_SKIP_BUILD === "1" ? "" : "bun run build && ";
  return {
    baseURL,
    webServer: {
      command: `bun e2e/siapkan-db.ts && ${build}bun --bun next start -H 127.0.0.1 -p ${process.env.E2E_PORT}`,
      url: `${baseURL}/login`,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: "pipe",
      env: {
        DATABASE_URL: databaseUrl,
        NEXTAUTH_URL: baseURL,
        NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET ?? randomBytes(32).toString("base64"),
        AUTH_TRUST_HOST: "true",
        INTERNAL_API_KEY: process.env.INTERNAL_API_KEY ?? randomBytes(16).toString("hex"),
      },
    },
  };
}

const luar = process.env.E2E_BASE_URL;
const { baseURL, webServer } = luar ? { baseURL: luar, webServer: undefined } : serverLokal();

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  // Lulus setelah retry tetap gagal di CI; retry 1 hanya untuk merekam trace (TESTING.md §5).
  failOnFlakyTests: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /\.setup\.ts$/ },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
  ],
  webServer,
});
