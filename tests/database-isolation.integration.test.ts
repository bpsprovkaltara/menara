import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { expect, it } from "bun:test";
import { hapusDatabaseUjiLokal, muatEnvTest, namaDatabaseUji, siapkanDatabaseUji, urlServerUji } from "./helpers/database-uji";

it("run paralel mengkloning templat tanpa berbagi data atau menghapus database run lain", async () => {
  muatEnvTest();
  const server = urlServerUji();
  if (!server) throw new Error("TEST_DATABASE_URL wajib tersedia untuk test integrasi");
  const adminUrl = new URL(server);
  if (!adminUrl.pathname || adminUrl.pathname === "/") adminUrl.pathname = "/postgres";
  const adminA = new Client({ connectionString: adminUrl.toString() });
  const adminB = new Client({ connectionString: adminUrl.toString() });
  const slug = `isolasi_${randomBytes(6).toString("hex")}`;
  const runA = randomBytes(8).toString("hex");
  const runB = randomBytes(8).toString("hex");
  const runC = randomBytes(8).toString("hex");
  const namaA = namaDatabaseUji(slug, "", runA);
  const namaB = namaDatabaseUji(slug, "", runB);
  const namaC = namaDatabaseUji(slug, "", runC);
  const slugSebelumnya = process.env.TEST_DB_SLUG;
  process.env.TEST_DB_SLUG = slug;
  await Promise.all([adminA.connect(), adminB.connect()]);
  const migrasi = async (url: string) => {
    const database = new Client({ connectionString: url });
    await database.connect();
    try {
      await database.query("CREATE TABLE sentinel (nilai text NOT NULL)");
    } finally {
      await database.end();
    }
  };
  try {
    const [urlA, urlB] = await Promise.all([
      siapkanDatabaseUji({ server, slug, runId: runA, admin: adminA, hash: "uji", migrasi }),
      siapkanDatabaseUji({ server, slug, runId: runB, admin: adminB, hash: "uji", migrasi }),
    ]);
    const dbA = new Client({ connectionString: urlA });
    const dbB = new Client({ connectionString: urlB });
    await Promise.all([dbA.connect(), dbB.connect()]);
    try {
      await dbA.query("INSERT INTO sentinel VALUES ('hanya run a')");
      expect((await dbB.query("SELECT nilai FROM sentinel")).rows).toEqual([]);
    } finally {
      await dbB.end();
    }
    try {
      await hapusDatabaseUjiLokal("", runB);
      await hapusDatabaseUjiLokal("", runB);
      expect((await dbA.query("SELECT nilai FROM sentinel")).rows).toEqual([{ nilai: "hanya run a" }]);
      const urlC = await siapkanDatabaseUji({ server, slug, runId: runC, admin: adminB, hash: "migrasi-baru", migrasi });
      const dbC = new Client({ connectionString: urlC });
      await dbC.connect();
      try {
        expect((await dbC.query("SELECT nilai FROM sentinel")).rows).toEqual([]);
        expect((await dbA.query("SELECT nilai FROM sentinel")).rows).toEqual([{ nilai: "hanya run a" }]);
      } finally {
        await dbC.end();
      }
    } finally {
      await dbA.end();
    }
  } finally {
    for (const nama of [namaA.run, namaB.run, namaC.run, namaA.templat]) {
      await adminA.query(`DROP DATABASE IF EXISTS "${nama}" WITH (FORCE)`);
    }
    await Promise.all([adminA.end(), adminB.end()]);
    if (slugSebelumnya === undefined) delete process.env.TEST_DB_SLUG;
    else process.env.TEST_DB_SLUG = slugSebelumnya;
  }
}, 30_000);
