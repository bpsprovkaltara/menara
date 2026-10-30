/**
 * Database integration test per worktree (TESTING.md workspace §2).
 *
 * Nama diturunkan dari slug worktree: templat `menara_<slug>_tmpl_test`
 * dimigrasikan ulang hanya bila hash migrasi berubah, lalu DB run
 * `menara_<slug>_test` dibuat dari templat itu. Dua worktree memakai dua DB
 * sehingga suite integrasi bisa berjalan bersamaan.
 *
 * Koneksi server berasal dari `TEST_DATABASE_URL` (tanpa nama DB); URL
 * aplikasi `DATABASE_URL` tidak pernah dipakai sebagai fallback.
 */
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { inject } from "vitest";

export const POLA_NAMA_DB_UJI = /^[a-z0-9_]+_test$/;
const HOST_LOKAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const AWALAN_HASH = "menara-schema:";

declare module "vitest" {
  export interface ProvidedContext {
    menaraTestDatabaseUrl: string | null;
  }
}

/** Sama dengan `snake()` di scripts/gc-test-dbs.py workspace. */
export function snake(nama: string): string {
  return nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** `main` untuk checkout utama, nama folder worktree untuk worktree lain. */
export function slugWorktree(cwd = process.cwd(), env: Record<string, string | undefined> = process.env): string {
  const override = env.TEST_DB_SLUG?.trim();
  if (override) return snake(override) || "main";
  try {
    const git = (args: string[]) =>
      execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const toplevel = git(["rev-parse", "--show-toplevel"]);
    const common = path.resolve(cwd, git(["rev-parse", "--git-common-dir"]));
    return path.dirname(common) === toplevel ? "main" : snake(path.basename(toplevel)) || "main";
  } catch {
    return "main";
  }
}

export function namaDatabaseUji(slug: string): { templat: string; run: string } {
  return { templat: `menara_${slug}_tmpl_test`, run: `menara_${slug}_test` };
}

/** Tolak nama di luar `^[a-z0-9_]+_test$` sebelum ada satu pun penulisan. */
export function pastikanNamaDatabaseUji(nama: string): string {
  if (!POLA_NAMA_DB_UJI.test(nama)) {
    throw new Error(`Nama database uji "${nama}" ditolak: wajib cocok ${POLA_NAMA_DB_UJI}`);
  }
  return nama;
}

/** URL server uji yang hanya boleh menunjuk host lokal. */
export function urlServerUji(env: Record<string, string | undefined> = process.env): URL | null {
  const nilai = env.TEST_DATABASE_URL?.trim();
  if (!nilai) return null;
  const url = new URL(nilai);
  if (!/^postgres(ql)?:$/.test(url.protocol)) {
    throw new Error("TEST_DATABASE_URL wajib berskema postgresql://");
  }
  if (!HOST_LOKAL.has(url.hostname) || url.searchParams.has("host")) {
    throw new Error("TEST_DATABASE_URL wajib menunjuk localhost/127.0.0.1");
  }
  return url;
}

export function urlDatabase(server: URL, nama: string): string {
  const url = new URL(server);
  url.pathname = `/${pastikanNamaDatabaseUji(nama)}`;
  return url.toString();
}

/** Hash isi `prisma/migrations`: templat dibangun ulang bila berubah. */
export function hashMigrasi(folder = path.resolve(__dirname, "../../prisma/migrations")): string {
  const hash = createHash("sha256");
  const telusuri = (dir: string) => {
    for (const nama of readdirSync(dir).sort()) {
      const jalur = path.join(dir, nama);
      if (statSync(jalur).isDirectory()) telusuri(jalur);
      else hash.update(path.relative(folder, jalur)).update("\0").update(readFileSync(jalur)).update("\0");
    }
  };
  telusuri(folder);
  return hash.digest("hex");
}

/** Klien SQL minimal; dipisah agar guard bisa diuji tanpa server. */
export interface KlienAdmin {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

export interface OpsiSiapkan {
  server: URL;
  slug: string;
  admin: KlienAdmin;
  hash: string;
  migrasi: (urlTemplat: string) => void;
}

/**
 * Pastikan templat mutakhir lalu buat ulang DB run dari templat. Nama
 * diperiksa sebelum query pertama dikirim.
 */
export async function siapkanDatabaseUji({ server, slug, admin, hash, migrasi }: OpsiSiapkan): Promise<string> {
  const { templat, run } = namaDatabaseUji(slug);
  pastikanNamaDatabaseUji(templat);
  pastikanNamaDatabaseUji(run);

  const ada = await admin.query(
    "SELECT shobj_description(oid, 'pg_database') AS komentar FROM pg_database WHERE datname = $1",
    [templat],
  );
  const komentar = ada.rows[0]?.komentar;
  if (komentar !== `${AWALAN_HASH}${hash}`) {
    await admin.query(`DROP DATABASE IF EXISTS "${templat}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${templat}"`);
    migrasi(urlDatabase(server, templat));
    await admin.query(`COMMENT ON DATABASE "${templat}" IS '${AWALAN_HASH}${hash}'`);
  }
  await admin.query(`DROP DATABASE IF EXISTS "${run}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${run}" TEMPLATE "${templat}"`);
  return urlDatabase(server, run);
}

/** `prisma migrate deploy` ke URL yang sudah lolos guard. */
export function migrasiPrisma(urlTemplat: string): void {
  const hasil = spawnSync("bunx", ["prisma", "migrate", "deploy"], {
    cwd: path.resolve(__dirname, "../.."),
    env: { ...process.env, DATABASE_URL: urlTemplat },
    encoding: "utf8",
  });
  if (hasil.status !== 0) {
    throw new Error(`prisma migrate deploy gagal untuk templat uji:\n${hasil.stderr || hasil.stdout}`);
  }
}

/**
 * URL DB run yang disiapkan globalSetup, atau `null` (suite integrasi skip)
 * bila `TEST_DATABASE_URL` tidak diisi.
 */
export function safeTestDatabaseUrl(): string | null {
  const value = inject("menaraTestDatabaseUrl");
  if (!value) return null;
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  return HOST_LOKAL.has(url.hostname) && POLA_NAMA_DB_UJI.test(database) ? value : null;
}
