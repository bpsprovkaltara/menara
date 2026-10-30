/**
 * Sisi Vitest helper DB uji: lihat `database-uji.ts` untuk aturan nama dan
 * pembuatan DB. URL DB run dioper globalSetup lewat `provide`/`inject`.
 */
import { inject } from "vitest";
import { HOST_LOKAL, POLA_NAMA_DB_UJI } from "./database-uji";

export * from "./database-uji";

declare module "vitest" {
  export interface ProvidedContext {
    menaraTestDatabaseUrl: string | null;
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
