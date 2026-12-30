/** Saklar SSO: hanya literal "true" yang mendaftarkan provider Accounts. */
import { expect, it, mock } from "bun:test";

mock.module("@/infrastructure/database/prisma/client", () => ({ prisma: {} }));

it.each(["TRUE", "1", ""])("ACCOUNTS_SSO_ENABLED=%j tidak mendaftarkan provider accounts", async (nilai) => {
  process.env.ACCOUNTS_SSO_ENABLED = nilai;
  const { isAccountsSsoEnabled } = await import("@/infrastructure/auth/accounts-sso");
  expect(isAccountsSsoEnabled()).toBe(false);
  const { authConfig } = await import("@/infrastructure/auth/auth.config");
  // Modul dimuat sekali per berkas, jadi daftar provider mencerminkan nilai pertama.
  expect(authConfig.providers.map((p) => (typeof p === "function" ? p() : p).id)).toEqual(["credentials"]);
});
