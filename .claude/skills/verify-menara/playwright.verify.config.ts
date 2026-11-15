/**
 * Config Playwright verify-menara: menyetir instance dari `scripts/verify.ts
 * launch` (baseURL dibaca dari state run), bukan webServer milik
 * playwright.config.ts root. Project `setup` memakai ulang `e2e/auth.setup.ts`
 * sehingga `e2e/.auth/<akun>.json` cocok dengan secret instance ini.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const ROOT = path.resolve(__dirname, "../../..");
// Verify menggunakan direktori auth miliknya sendiri, bukan run E2E bersamaan.
delete process.env.TEST_RUN_ID;
const STATE = path.join(ROOT, ".claude/verify-run/state.json");
if (!existsSync(STATE)) throw new Error("verify-menara: no running instance; run scripts/verify.ts launch first");
const { baseURL } = JSON.parse(readFileSync(STATE, "utf8")) as { baseURL: string };

export default defineConfig({
  // Playwright menghapus outputDir di awal run: subfolder sendiri agar bukti fitur tidak ikut terhapus.
  outputDir: path.join(ROOT, "test-results/verify/.playwright"),
  retries: 0,
  // Journey memakai state bersama, tetap serial dalam anggaran worker mesin.
  workers: Math.min(1, Number(process.env.PW_WORKERS ?? 2)),
  globalTimeout: 45 * 60_000,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "setup", testDir: path.join(ROOT, "e2e"), testMatch: /auth\.setup\.ts$/ },
    {
      name: "verify",
      testDir: path.join(__dirname, "journeys"),
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
});
