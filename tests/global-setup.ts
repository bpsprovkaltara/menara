/**
 * globalSetup Vitest: siapkan DB integrasi worktree ini sekali per run.
 * Tanpa `TEST_DATABASE_URL` (env atau `.env.test`), suite integrasi skip.
 */
import type { TestProject } from "vitest/node";
import { siapkanDatabaseUjiLokal } from "./helpers/database-uji";

export default async function setup(project: TestProject): Promise<void> {
  const url = await siapkanDatabaseUjiLokal();
  if (!url) {
    console.warn("[menara-test-db] TEST_DATABASE_URL kosong: suite integrasi di-skip (lihat docs/testing.md).");
  }
  project.provide("menaraTestDatabaseUrl", url);
}
