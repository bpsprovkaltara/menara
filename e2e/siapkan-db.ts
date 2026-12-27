/**
 * Dijalankan webServer sebelum `next start`: buat ulang DB E2E dari templat
 * worktree lalu seed (data demo + akun uji). Nama DB harus sama dengan
 * `DATABASE_URL` yang disusun playwright.config.ts.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { siapkanDatabaseUjiLokal } from "../tests/helpers/database-uji";
import { tanamAkunImpor } from "./tanam-worker";
import { tanamRiwayatTim } from "./tanam-riwayat-tim";
import { tanamRingkasan } from "./tanam-ringkasan";

const url = await siapkanDatabaseUjiLokal("_e2e");
if (!url || url !== process.env.DATABASE_URL) {
  throw new Error("DB E2E tidak cocok dengan DATABASE_URL server atau TEST_DATABASE_URL kosong");
}
const seed = spawnSync("bun", ["prisma/seed.ts"], {
  cwd: path.resolve(__dirname, ".."),
  env: { ...process.env, NODE_ENV: "test", SEED_DEMO_DATA: process.env.E2E_REFERENCE_ONLY === "1" ? "false" : "true" },
  stdio: ["ignore", "ignore", "inherit"],
});
if (seed.status !== 0) throw new Error("seed DB E2E gagal");
if (process.env.E2E_REFERENCE_ONLY === "1") await tanamAkunImpor(url);
else await tanamRiwayatTim(url);
// Data sintetis tambahan hanya untuk screenshot halaman ringkasan (lihat tanam-ringkasan.ts).
if (process.env.E2E_SCREENSHOTS === "1") await tanamRingkasan(url);
