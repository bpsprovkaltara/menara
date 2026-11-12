/** CLI nyata; Postgres dan perintah seed/build memakai double, tanpa DB live. */
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "bun:test";

const ROOT = path.resolve(__dirname, "..");
const SCRIPT = ".claude/skills/verify-menara/scripts/verify.ts";
const OTHER_DB = "menara_unrelated_verify_1111111111111111_test";
const OWN_DB = "menara_startup_verify_0123456789abcdef_test";

function fixture(stage: string) {
  const root = mkdtempSync(path.join(tmpdir(), "menara-verify-startup-"));
  const state = path.join(root, ".claude/verify-run/state.json");
  const database = path.join(root, "databases.json");
  const previous = JSON.stringify({ pid: 2147483647, port: 1, databaseUrl: `postgresql://localhost/${OTHER_DB}` });
  for (const dir of [path.dirname(SCRIPT), ".claude/verify-run", "tests/helpers", "prisma/migrations", "bin"]) {
    mkdirSync(path.join(root, dir), { recursive: true });
  }
  cpSync(path.join(ROOT, SCRIPT), path.join(root, SCRIPT));
  cpSync(path.join(ROOT, "tests/helpers/database-uji.ts"), path.join(root, "tests/helpers/database-uji.ts"));
  symlinkSync(path.join(ROOT, "node_modules"), path.join(root, "node_modules"));
  writeFileSync(path.join(root, "prisma/migrations/migration_lock.toml"), 'provider = "postgresql"');
  writeFileSync(state, previous);
  writeFileSync(database, JSON.stringify([OTHER_DB]));
  writeFileSync(path.join(root, "preload.ts"), `
    import { mock } from "bun:test";
    import * as fs from "node:fs";
    import { EventEmitter } from "node:events";
    const { readFileSync, writeFileSync } = fs;
    if (process.env.FAKE_STAGE === "port") require("node:net").createServer = () =>
      Object.assign(new EventEmitter(), {
        listen() { queueMicrotask(() => this.emit("error", new Error("injected port failure"))); return this; }
      });
    if (process.env.FAKE_STAGE === "state") mock.module("node:fs", () => ({
      ...fs, renameSync() { throw new Error("injected state publication failure"); }
    }));
    mock.module("pg", () => ({ Client: class {
      async connect() {}
      async end() {}
      async query(sql) {
        const file = process.env.FAKE_DATABASES;
        const names = new Set(JSON.parse(readFileSync(file, "utf8")));
        const name = sql.match(/(?:CREATE|DROP) DATABASE(?: IF EXISTS)? "([a-z0-9_]+)"/)?.[1];
        if (name === "${OWN_DB}" && sql.startsWith("DROP") && process.env.FAKE_STAGE === "seed-cleanup") {
          throw new Error("injected owned DB cleanup failure");
        }
        if (name && sql.startsWith("CREATE")) names.add(name);
        if (name && sql.startsWith("DROP")) names.delete(name);
        writeFileSync(file, JSON.stringify([...names]));
        return { rows: [] };
      }
    }}));
  `);
  writeFileSync(path.join(root, "bin/bunx"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  writeFileSync(path.join(root, "bin/git"), `#!/bin/sh\nprintf '%040d\\n' 1\n`, { mode: 0o755 });
  const replacement = JSON.stringify({ pid: 2147483646, port: 2, databaseUrl: `postgresql://localhost/${OTHER_DB}` });
  writeFileSync(path.join(root, "replacement.json"), replacement);
  writeFileSync(path.join(root, "server.ts"), `
    import { writeFileSync } from "node:fs";
    writeFileSync(process.env.FAKE_PID, String(process.pid));
    if (process.env.FAKE_STAGE === "readiness") process.exit(44);
    Bun.serve({ hostname: "127.0.0.1", port: Number(new URL(process.env.NEXTAUTH_URL).port),
      fetch: () => Response.json({status:"ok"}) });
  `);
  writeFileSync(path.join(root, "bin/bun"), `#!/bin/sh
case "$1:$2" in
  prisma/seed.ts:) case "$FAKE_STAGE" in seed|seed-cleanup) exit 42 ;; esac ;;
  run:build)
    [ "$FAKE_STAGE" = build ] && exit 43
    [ "$FAKE_STAGE" = spawn ] && rm "$0"
    [ "$FAKE_STAGE" = replacement ] && cp "$FAKE_REPLACEMENT" "$FAKE_STATE"
    ;;
  --bun:next) exec "$FAKE_REAL_BUN" "$FAKE_SERVER" ;;
esac
exit 0
`, { mode: 0o755 });
  const env = {
    ...process.env,
    TMPDIR: process.env.TMPDIR,
    PATH: `${root}/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
    TEST_DATABASE_URL: "postgresql://localhost/",
    TEST_DB_SLUG: "startup",
    TEST_RUN_ID: "0123456789abcdef",
    VERIFY_SKIP_BUILD: "0",
    FAKE_STAGE: stage,
    FAKE_DATABASES: database,
    FAKE_REAL_BUN: process.execPath,
    FAKE_SERVER: path.join(root, "server.ts"),
    FAKE_PID: path.join(root, "server.pid"),
    FAKE_REPLACEMENT: path.join(root, "replacement.json"),
    FAKE_STATE: state,
  };
  return {
    root, state, previous, replacement,
    run: (command = "launch") => spawnSync(process.execPath, ["--preload", path.join(root, "preload.ts"), path.join(root, SCRIPT), command], {
      cwd: root, env, encoding: "utf8", timeout: 10_000,
    }),
    databases: () => JSON.parse(readFileSync(database, "utf8")) as string[],
    assertNoOwnedProcess: () => {
      if (existsSync(env.FAKE_PID)) {
        const pid = Number(readFileSync(env.FAKE_PID, "utf8"));
        expect(() => process.kill(pid, 0)).toThrow();
      }
      expect(readdirSync(path.dirname(state)).filter((name) => /^state-[a-f0-9]+\.json$/.test(name))).toEqual([]);
    },
    dispose: () => {
      try {
        const pid = Number(readFileSync(env.FAKE_PID, "utf8"));
        if (pid > 0) process.kill(-pid, "SIGKILL");
      } catch (error) {
        if (!["ENOENT", "ESRCH"].includes((error as NodeJS.ErrnoException).code ?? "")) throw error;
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  };
}

it.each(["seed", "build"])("startup gagal pada %s membersihkan DB sendiri dan mempertahankan state run lama", (stage) => {
  const f = fixture(stage);
  try {
    const result = f.run();
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(stage === "seed" ? "prisma/seed.ts failed (42)" : "run build failed (43)");
    expect(f.databases()).toContain(OTHER_DB);
    expect(readFileSync(f.state, "utf8")).toBe(f.previous);
    expect(f.databases()).not.toContain(OWN_DB);
    f.assertNoOwnedProcess();
  } finally {
    f.dispose();
  }
});

it.each([
  ["port", "injected port failure"],
  ["spawn", "Executable not found"],
  ["state", "injected state publication failure"],
  ["readiness", "next start exited"],
  ["replacement", "run state changed during launch"],
])("startup gagal pada %s tidak menghapus DB/state run lain", (stage, message) => {
  const f = fixture(stage);
  try {
    const result = f.run();
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(message);
    expect(f.databases()).not.toContain(OWN_DB);
    expect(f.databases()).toContain(OTHER_DB);
    expect(readFileSync(f.state, "utf8")).toBe(stage === "replacement" ? f.replacement : f.previous);
    f.assertNoOwnedProcess();
  } finally { f.dispose(); }
});

it("kegagalan cleanup dilaporkan bersama error startup asli", () => {
  const f = fixture("seed-cleanup");
  try {
    const result = f.run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("prisma/seed.ts failed (42)");
    expect(result.stderr).toContain("cleanup also failed");
    expect(result.stderr).toContain("injected owned DB cleanup failure");
    expect(readFileSync(f.state, "utf8")).toBe(f.previous);
    expect(f.databases()).toContain(OTHER_DB);
  } finally { f.dispose(); }
});

it("launch dan cleanup normal memakai state run sendiri", () => {
  const f = fixture("success");
  try {
    expect(f.run().status).toBe(0);
    expect(f.databases()).toContain(OWN_DB);
    const result = f.run("cleanup");
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
    expect(f.databases()).not.toContain(OWN_DB);
    expect(f.databases()).toContain(OTHER_DB);
    expect(f.run("cleanup").stdout).toContain("nothing to clean");
    f.assertNoOwnedProcess();
  } finally { f.dispose(); }
});

it("instance lama yang hidup ditolak sebelum alokasi DB", () => {
  const f = fixture("success");
  const previous = JSON.stringify({ pid: process.pid, port: 1, baseURL: "http://127.0.0.1:1" });
  writeFileSync(f.state, previous);
  try {
    const result = f.run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("instance already running");
    expect(f.databases()).toEqual([OTHER_DB]);
    expect(readFileSync(f.state, "utf8")).toBe(previous);
  } finally { f.dispose(); }
});
