#!/usr/bin/env bun
/**
 * verify-menara: jalankan, periksa, dan bongkar instance Menara khusus
 * verifikasi. Cara pakai ada di SKILL.md:
 *
 *   .claude/skills/verify-menara/scripts/verify.ts launch   # DB _verify, seed, build, next start
 *   .claude/skills/verify-menara/scripts/verify.ts doctor   # layak di-drive?
 *   .claude/skills/verify-menara/scripts/verify.ts cleanup  # bunuh yang dimulai launch, simpan bukti
 *
 * State run ada di `.claude/verify-run/` (di-gitignore, tidak dihapus
 * `bun run test:e2e`); bukti ada di `test-results/verify/<feature-id>/`.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { Client } from "pg";
import {
  muatEnvTest,
  pastikanNamaDatabaseUji,
  siapkanDatabaseUjiLokal,
  urlServerUji,
} from "../../../../tests/helpers/database-uji";

const ROOT = path.resolve(__dirname, "../../../..");
const RUN_DIR = path.join(ROOT, ".claude/verify-run");
const STATE = path.join(RUN_DIR, "state.json");
const AUTH_DIR = path.join(ROOT, "e2e/.auth");
const SUFFIX = "_verify";

interface State {
  pid: number;
  port: number;
  baseURL: string;
  databaseUrl: string;
  buildId: string;
  head: string;
  startedAt: string;
}

const head = () => execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
const buildId = () => {
  const file = path.join(ROOT, ".next/BUILD_ID");
  return existsSync(file) ? readFileSync(file, "utf8").trim() : "";
};
const readState = (): State | null => (existsSync(STATE) ? (JSON.parse(readFileSync(STATE, "utf8")) as State) : null);
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const pgid = (pid: number) =>
  Number(spawnSync("ps", ["-o", "pgid=", "-p", String(pid)], { encoding: "utf8" }).stdout.trim()) || 0;
const listeners = (port: number) =>
  spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" })
    .stdout.split("\n")
    .filter(Boolean)
    .map(Number);

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => (typeof address === "object" && address ? resolve(address.port) : reject(new Error("no port"))));
    }).once("error", reject);
  });
}

async function ready(baseURL: string, pid: number, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!alive(pid)) throw new Error("next start exited; see .claude/verify-run/server.log");
    try {
      const health = await fetch(`${baseURL}/api/health`);
      const body = (await health.json()) as { status?: string };
      const login = await fetch(`${baseURL}/login`);
      if (health.ok && body.status === "ok" && login.status === 200) return;
    } catch {
      // Server belum menerima koneksi.
    }
    await new Promise((r) => setTimeout(r, 1000)); // shortcut: polling 1 s, cukup untuk start lokal
  }
  throw new Error(`not ready after ${timeoutMs / 1000}s`);
}

function run(cmd: string, args: string[], env: NodeJS.ProcessEnv): void {
  const result = spawnSync(cmd, args, { cwd: ROOT, env, stdio: ["ignore", "inherit", "inherit"] });
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed (${result.status})`);
}

async function launch(): Promise<void> {
  const old = readState();
  if (old && alive(old.pid)) throw new Error(`instance already running on ${old.baseURL}; run doctor or cleanup`);
  mkdirSync(RUN_DIR, { recursive: true });

  const databaseUrl = await siapkanDatabaseUjiLokal(SUFFIX);
  if (!databaseUrl) throw new Error("TEST_DATABASE_URL missing (.env.test of this checkout or the main checkout)");
  let ownedPid: number | undefined;
  let pendingState: string | undefined;
  try {
    const port = await freePort();
    const baseURL = `http://127.0.0.1:${port}`;
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      DATABASE_URL: databaseUrl,
      NEXTAUTH_URL: baseURL,
      NEXTAUTH_SECRET: randomBytes(32).toString("base64"),
      AUTH_TRUST_HOST: "true",
      INTERNAL_API_KEY: randomBytes(16).toString("hex"),
    };

    console.log(`seed ${new URL(databaseUrl).pathname.slice(1)}`);
    const referenceOnly = process.env.VERIFY_REFERENCE_ONLY === "1";
    run("bun", ["prisma/seed.ts"], { ...env, NODE_ENV: "test", SEED_DEMO_DATA: referenceOnly ? "false" : "true" });
    if (referenceOnly) run("bun", ["e2e/tanam-worker.ts", "--reference-only"], { ...env, NODE_ENV: "test" });
    if (process.env.VERIFY_SKIP_BUILD === "1" && buildId()) console.log(`build skipped (BUILD_ID ${buildId()})`);
    else run("bun", ["run", "build"], env);

    const log = openSync(path.join(RUN_DIR, "server.log"), "w");
    // detached: proses jadi pemimpin grup sendiri, jadi cleanup bisa membunuh grup ini saja.
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn("bun", ["--bun", "next", "start", "-H", "127.0.0.1", "-p", String(port)], {
        cwd: ROOT,
        env,
        detached: true,
        stdio: ["ignore", log, log],
      });
      ownedPid = child.pid;
    } finally {
      closeSync(log);
    }
    await new Promise<void>((resolve, reject) => {
      child.once("spawn", resolve);
      child.once("error", reject);
    });
    child.unref();
    const state: State = {
      pid: child.pid!,
      port,
      baseURL,
      databaseUrl,
      buildId: buildId(),
      head: head(),
      startedAt: new Date().toISOString(),
    };
    await ready(baseURL, state.pid, 120_000);
    if (JSON.stringify(readState()) !== JSON.stringify(old)) throw new Error("run state changed during launch");
    // Publikasikan setelah siap; kegagalan penulisan tidak merusak state lama.
    const stateFile = path.join(RUN_DIR, `state-${randomBytes(8).toString("hex")}.json`);
    const stateFd = openSync(stateFile, "wx");
    pendingState = stateFile;
    try {
      writeFileSync(stateFd, JSON.stringify(state, null, 2));
    } finally {
      closeSync(stateFd);
    }
    renameSync(stateFile, STATE);
    pendingState = undefined;
    console.log(`READY ${baseURL} pid=${state.pid} build=${state.buildId}`);
  } catch (error) {
    const failures: unknown[] = [error];
    try { if (ownedPid) await stopProcess(ownedPid); } catch (failure) { failures.push(failure); }
    try { await dropDatabase(databaseUrl); } catch (failure) { failures.push(failure); }
    try { if (pendingState) rmSync(pendingState, { force: true }); } catch (failure) { failures.push(failure); }
    if (failures.length > 1) throw new AggregateError(failures, "verify launch failed; cleanup also failed", { cause: error });
    throw error;
  }
}

async function sessionEmail(baseURL: string, file: string): Promise<string | null> {
  const { cookies } = JSON.parse(readFileSync(file, "utf8")) as { cookies: { name: string; value: string; domain: string }[] };
  const host = new URL(baseURL).hostname;
  const cookie = cookies.filter((c) => c.domain === host).map((c) => `${c.name}=${c.value}`).join("; ");
  if (!cookie) return null;
  const response = await fetch(`${baseURL}/api/auth/session`, { headers: { cookie } });
  const body = (await response.json().catch(() => null)) as { user?: { email?: string } } | null;
  return body?.user?.email ?? null;
}

async function doctor(): Promise<boolean> {
  const state = readState();
  if (!state) {
    console.log("FAIL no state: run launch");
    return false;
  }
  const checks: [string, boolean, string][] = [];
  checks.push(["process", alive(state.pid), `pid ${state.pid}`]);
  const owners = listeners(state.port);
  checks.push(["port", owners.length > 0 && owners.every((p) => pgid(p) === state.pid), `${state.port} listeners ${owners.join(",") || "none"} in pgid ${state.pid}`]);
  checks.push(["build", buildId() === state.buildId, `.next/BUILD_ID ${buildId()} vs started ${state.buildId}`]);
  checks.push(["head", head() === state.head, `HEAD ${head().slice(0, 7)} vs started ${state.head.slice(0, 7)}`]);
  const health = await fetch(`${state.baseURL}/api/health`).then((r) => r.json() as Promise<{ status?: string }>).catch(() => null);
  checks.push(["health", health?.status === "ok", `/api/health ${JSON.stringify(health)}`]);
  const states = existsSync(AUTH_DIR) ? readdirSync(AUTH_DIR).filter((f) => f.endsWith(".json")) : [];
  if (states.length === 0) checks.push(["auth", false, "e2e/.auth empty: run the drive command (setup project logs in)"]);
  for (const file of states) {
    const email = await sessionEmail(state.baseURL, path.join(AUTH_DIR, file)).catch(() => null);
    checks.push([`auth ${file}`, email === `${file.replace(/\.json$/, "")}@test.local`, email ?? "no session (stale: the drive command refreshes it)"]);
  }
  for (const [name, ok, detail] of checks) console.log(`${ok ? "PASS" : "FAIL"} ${name}: ${detail}`);
  return checks.every(([, ok]) => ok);
}

async function dropDatabase(databaseUrl: string): Promise<void> {
  const name = pastikanNamaDatabaseUji(new URL(databaseUrl).pathname.slice(1));
  if (!new RegExp(`${SUFFIX}(?:_[a-f0-9]{16})?_test$`).test(name)) throw new Error(`refusing to drop ${name}`);
  muatEnvTest();
  const server = urlServerUji();
  if (!server) throw new Error("TEST_DATABASE_URL missing during verify cleanup");
  server.pathname = "/postgres";
  const admin = new Client({ connectionString: server.toString() });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  } finally {
    await admin.end();
  }
}

async function stopProcess(pid: number): Promise<void> {
  // Hanya grup proses yang dimulai launch; pid yang sudah dipakai ulang proses lain dilewati.
  if (alive(pid) && pgid(pid) === pid) {
    process.kill(-pid, "SIGTERM");
    for (let i = 0; i < 20 && alive(pid); i++) await new Promise((r) => setTimeout(r, 250));
    if (alive(pid)) process.kill(-pid, "SIGKILL");
  }
}

async function cleanup(): Promise<void> {
  const state = readState();
  if (!state) {
    console.log("nothing to clean (no state)");
    return;
  }
  await stopProcess(state.pid);
  await dropDatabase(state.databaseUrl);
  rmSync(STATE);
  const left = listeners(state.port);
  console.log(`cleaned pid ${state.pid}; port ${state.port} ${left.length ? `still held by ${left.join(",")}` : "free"}`);
  console.log("evidence kept in test-results/verify/");
}

const command = process.argv[2];
const actions: Record<string, () => Promise<unknown>> = { launch, doctor, cleanup };
if (!actions[command]) {
  console.error("usage: verify.ts launch|doctor|cleanup");
  process.exit(2);
}
actions[command]()
  .then((ok) => process.exit(ok === false ? 1 : 0))
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    if (error instanceof AggregateError) {
      for (const failure of error.errors) console.error(failure instanceof Error ? failure.message : failure);
    }
    process.exit(1);
  });
