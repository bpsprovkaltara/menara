/**
 * Sisi bun test helper DB uji: lihat `database-uji.ts` untuk aturan nama dan
 * pembuatan DB. URL DB run dioper `scripts/test.ts` lewat env (`MENARA_TEST_PROJECT`, `MENARA_TEST_DATABASE_URL`).
 */
import { HOST_LOKAL, POLA_NAMA_DB_UJI } from "./database-uji";

export * from "./database-uji";

/**
 * URL DB run yang disiapkan `scripts/test.ts`, atau `null` (suite integrasi skip)
 * bila `TEST_DATABASE_URL` tidak diisi.
 */
export function safeTestDatabaseUrl(): string | null {
  // Lane unit tidak punya DB uji: test DB di sana akan skip diam-diam, jadi tolak.
  if (process.env.MENARA_TEST_PROJECT !== "integration") {
    throw new Error("Test ini memakai DB uji: ganti nama berkasnya menjadi *.integration.test.ts.");
  }
  const value = process.env.MENARA_TEST_DATABASE_URL;
  if (!value) return null;
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  return HOST_LOKAL.has(url.hostname) && POLA_NAMA_DB_UJI.test(database) ? value : null;
}
