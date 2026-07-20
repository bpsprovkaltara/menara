import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { PEGAWAI_OUTBOX_ADVISORY_LOCK_ID } from "../src/core/services/pegawai-change-log";

function safeTestDatabaseUrl(): string | null {
  const value = process.env.DATABASE_URL;
  if (!value) return null;
  const url = new URL(value);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return isLocal && database === "menara_test" ? value : null;
}

const databaseUrl = safeTestDatabaseUrl();

describe.runIf(databaseUrl)("pegawai outbox advisory-lock concurrency", () => {
  it("prevents a lower cursor from committing after a higher cursor", async () => {
    const first = new Client({ connectionString: databaseUrl! });
    const second = new Client({ connectionString: databaseUrl! });
    const marker = `concurrency-test-${randomUUID()}`;
    const firstPegawaiId = `${marker}-first`;
    const secondPegawaiId = `${marker}-second`;

    await Promise.all([first.connect(), second.connect()]);
    try {
      await first.query("BEGIN");
      await first.query("SELECT pg_advisory_xact_lock($1)", [
        PEGAWAI_OUTBOX_ADVISORY_LOCK_ID,
      ]);
      const firstInsert = await first.query<{ id: string }>(
        `INSERT INTO public.pegawai_change_log
          (pegawai_id, nip, action, payload, source)
         VALUES ($1, $2, 'UPSERT', $3::jsonb, $4)
         RETURNING id::text`,
        [firstPegawaiId, "199001012020011001", "{}", marker],
      );

      await second.query("BEGIN");
      let secondAcquiredLock = false;
      const secondLock = second
        .query("SELECT pg_advisory_xact_lock($1)", [
          PEGAWAI_OUTBOX_ADVISORY_LOCK_ID,
        ])
        .then(() => {
          secondAcquiredLock = true;
        });

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(secondAcquiredLock).toBe(false);

      await first.query("COMMIT");
      await secondLock;
      const secondInsert = await second.query<{ id: string }>(
        `INSERT INTO public.pegawai_change_log
          (pegawai_id, nip, action, payload, source)
         VALUES ($1, $2, 'UPSERT', $3::jsonb, $4)
         RETURNING id::text`,
        [secondPegawaiId, "199001012020011002", "{}", marker],
      );
      await second.query("COMMIT");

      expect(BigInt(firstInsert.rows[0].id)).toBeLessThan(
        BigInt(secondInsert.rows[0].id),
      );

      const committed = await first.query<{ pegawai_id: string }>(
        `SELECT pegawai_id
           FROM public.pegawai_change_log
          WHERE source = $1
          ORDER BY id ASC`,
        [marker],
      );
      expect(committed.rows.map((row) => row.pegawai_id)).toEqual([
        firstPegawaiId,
        secondPegawaiId,
      ]);
    } finally {
      await Promise.allSettled([first.query("ROLLBACK"), second.query("ROLLBACK")]);
      await first.query("DELETE FROM public.pegawai_change_log WHERE source = $1", [marker]);
      await Promise.allSettled([first.end(), second.end()]);
    }
  }, 10_000);
});
