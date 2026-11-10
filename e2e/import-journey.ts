import { test as base, expect } from "@playwright/test";
import { Client } from "pg";

// Reference journeys run serially. Keep the exact pre-test rows, not just fixed
// synthetic identities, so a failed assertion or a retry cannot leak mutations.
const tables = [
  "pegawai", "users", "periode_perencanaan", "formasi_jabatan",
  "kebutuhan_pegawai", "kebutuhan_pegawai_detail", "abk_conflict_observation",
  "abk_conflict_transition", "penugasan_jabatan", "abk_name_mapping",
  "audit_log", "pegawai_change_log", "api_clients",
] as const;

export const test = base.extend<{ importJourney: void }>({
  importJourney: [async ({ context }, use) => {
    const value = process.env.E2E_DATABASE_URL;
    if (!value || process.env.E2E_REFERENCE_ONLY !== "1") throw new Error("Perjalanan impor memerlukan DB referensi disposable");
    const url = new URL(value);
    if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host") || !/^[a-z0-9_]+_test$/.test(decodeURIComponent(url.pathname.slice(1)))) {
      throw new Error("Reset perjalanan hanya boleh memakai Postgres lokal *_test");
    }
    const db = new Client({ connectionString: value });
    await db.connect();
    try {
      for (const table of tables) await db.query(`CREATE TEMP TABLE "before_${table}" AS TABLE "${table}"`);
      try {
        // eslint-disable-next-line react-hooks/rules-of-hooks -- Playwright fixture runner, bukan React Hook
        await use();
      } finally {
        await context.close();
        await db.query("BEGIN");
        try {
          for (const table of [...tables].reverse()) {
            await db.query(`DELETE FROM "${table}" t WHERE NOT EXISTS (SELECT 1 FROM "before_${table}" b WHERE b.id = t.id)`);
          }
          for (const table of tables) {
            const columns = (await db.query<{ attname: string }>("SELECT attname FROM pg_attribute WHERE attrelid = $1::regclass AND attnum > 0 AND NOT attisdropped ORDER BY attnum", [table])).rows.map((row) => row.attname);
            const updates = columns.filter((name) => name !== "id").map((name) => `"${name}" = EXCLUDED."${name}"`).join(", ");
            await db.query(`INSERT INTO "${table}" SELECT * FROM "before_${table}" ON CONFLICT (id) DO UPDATE SET ${updates}`);
          }
          await db.query("COMMIT");
        } catch (error) {
          await db.query("ROLLBACK");
          throw error;
        }
      }
    } finally {
      await db.end();
    }
  }, { auto: true }],
});

export { expect };
