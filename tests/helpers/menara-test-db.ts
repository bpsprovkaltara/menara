/**
 * URL database integration test yang aman: hanya host localhost/127.0.0.1
 * dengan nama database persis `menara_test`. Selain itu `null` (suite skip).
 * Disalin dari `tests/periode-finalisasi-race.test.ts`.
 */
export function safeTestDatabaseUrl(): string | null {
  const value = process.env.DATABASE_URL;
  if (!value) return null;
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return isLocal && database === "menara_test" ? value : null;
}
