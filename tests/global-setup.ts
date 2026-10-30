/**
 * globalSetup Vitest: siapkan DB integrasi worktree ini sekali per run.
 * Tanpa `TEST_DATABASE_URL` (env atau `.env.test`), suite integrasi skip.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import type { TestProject } from "vitest/node";
import {
  hashMigrasi,
  migrasiPrisma,
  siapkanDatabaseUji,
  slugWorktree,
  urlServerUji,
} from "./helpers/menara-test-db";

/** `.env.test` worktree ini, atau milik checkout utama (berkas di-gitignore,
 * jadi worktree baru tidak membawanya). */
function cariEnvTest(): string | null {
  const lokal = path.resolve(__dirname, "../.env.test");
  if (existsSync(lokal)) return lokal;
  try {
    const common = execFileSync("git", ["rev-parse", "--git-common-dir"], {
      cwd: __dirname,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    const utama = path.join(path.dirname(path.resolve(__dirname, common)), ".env.test");
    return existsSync(utama) ? utama : null;
  } catch {
    return null;
  }
}

/** Baca variabel `TEST_*` dari `.env.test` tanpa menimpa env yang sudah ada
 * (CI mengisi env langsung). `DATABASE_URL` di berkas lama sengaja diabaikan. */
function muatEnvTest(): void {
  const berkas = cariEnvTest();
  if (!berkas) return;
  for (const baris of readFileSync(berkas, "utf8").split(/\r?\n/)) {
    const cocok = baris.match(/^\s*(TEST_[A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!cocok || process.env[cocok[1]] !== undefined) continue;
    process.env[cocok[1]] = cocok[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

export default async function setup(project: TestProject): Promise<void> {
  muatEnvTest();
  const server = urlServerUji();
  if (!server) {
    console.warn("[menara-test-db] TEST_DATABASE_URL kosong: suite integrasi di-skip (lihat docs/testing.md).");
    project.provide("menaraTestDatabaseUrl", null);
    return;
  }
  // URL server tanpa nama DB: koneksi admin memakai DB pemeliharaan `postgres`.
  const urlAdmin = new URL(server);
  if (urlAdmin.pathname === "" || urlAdmin.pathname === "/") urlAdmin.pathname = "/postgres";
  const admin = new Client({ connectionString: urlAdmin.toString() });
  await admin.connect();
  try {
    const url = await siapkanDatabaseUji({
      server,
      slug: slugWorktree(),
      admin,
      hash: hashMigrasi(),
      migrasi: migrasiPrisma,
    });
    project.provide("menaraTestDatabaseUrl", url);
  } finally {
    await admin.end();
  }
}
