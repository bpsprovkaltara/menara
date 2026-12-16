/**
 * Walkthrough: skrip di `walkthroughs/*.walk.ts` merekam videonya sendiri (konteks per peran,
 * viewport = ukuran video), jadi config ini tidak menyalakan `video` global dan tanpa slowMo.
 * Gabungkan hasilnya dengan `scripts/walkthrough.sh <feature-id>`.
 */
import path from "node:path";
import { defineConfig } from "@playwright/test";
import base from "./playwright.verify.config";

const ROOT = path.resolve(__dirname, "../../..");
const [setup] = base.projects!;

export default defineConfig({
  ...base,
  expect: { timeout: 15_000 },
  outputDir: path.join(ROOT, "test-results/verify/.walkthrough/.playwright"),
  use: { baseURL: base.use!.baseURL, actionTimeout: 15_000, trace: "off", screenshot: "off", video: "off" },
  projects: [
    setup,
    { name: "walk", testDir: path.join(__dirname, "walkthroughs"), testMatch: /\.walk\.ts$/, dependencies: ["setup"] },
  ],
});
