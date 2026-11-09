import { hapusDatabaseUjiLokal } from "../tests/helpers/database-uji";
import { rm } from "node:fs/promises";
import path from "node:path";

export default async function bersihkanDatabaseE2e(): Promise<void> {
  const runId = process.env.TEST_RUN_ID;
  if (!runId || !/^[a-f0-9]{16}$/.test(runId)) throw new Error("TEST_RUN_ID tidak valid saat cleanup E2E");
  try {
    if (!process.env.E2E_BASE_URL) await hapusDatabaseUjiLokal("_e2e", runId);
  } finally {
    await rm(path.join(__dirname, ".auth", runId), { recursive: true, force: true });
  }
}
