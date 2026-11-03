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
    /** Project Vitest yang menjalankan berkas ini (`vitest.config.ts`). */
    menaraTestProject: "unit" | "integration";
  }
}

/**
 * URL DB run yang disiapkan globalSetup, atau `null` (suite integrasi skip)
 * bila `TEST_DATABASE_URL` tidak diisi.
 */
export function safeTestDatabaseUrl(): string | null {
  // Project unit tidak punya globalSetup DB: test DB di sana akan skip diam-diam, jadi tolak.
  if (inject("menaraTestProject") !== "integration") {
    throw new Error("Test ini memakai DB uji: ganti nama berkasnya menjadi *.integration.test.ts.");
  }
  const value = inject("menaraTestDatabaseUrl");
  if (!value) return null;
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  return HOST_LOKAL.has(url.hostname) && POLA_NAMA_DB_UJI.test(database) ? value : null;
}
