/**
 * globalSetup Vitest: siapkan DB integrasi worktree ini sekali per run.
 * Tanpa `TEST_DATABASE_URL` (env atau `.env.test`), project integration gagal.
 */
import type { TestProject } from "vitest/node";
import { randomBytes } from "node:crypto";
import { hapusDatabaseUjiLokal, siapkanDatabaseUjiLokal } from "./helpers/database-uji";

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const runId = randomBytes(8).toString("hex");
  const url = await siapkanDatabaseUjiLokal("", runId);
  if (!url) {
    // Project integrasi tanpa DB adalah kegagalan, bukan skip hijau; `check` tetap bebas service.
    throw new Error("[menara-test-db] TEST_DATABASE_URL kosong: project integration butuh DB uji (lihat docs/testing.md).");
  }
  project.provide("menaraTestDatabaseUrl", url);
  return () => hapusDatabaseUjiLokal("", runId);
}
