/**
 * Pembungkus `bun test` (ADR 0003): lane unit/integration, batas waktu luar,
 * dan siklus hidup DB uji integrasi.
 *
 *   bun scripts/test.ts unit [-- argumen bun test]
 *   bun scripts/test.ts integration [-- argumen bun test]
 *   bun scripts/test.ts all
 *
 * Kenapa pembungkus: `bun test` tidak punya project maupun globalSetup, dan
 * mode gagalnya adalah hang tanpa error (mock factory async), jadi run dibatasi
 * waktu dari luar. DB integrasi dibuat sekali per run lalu dihapus di `finally`.
 */
import { randomBytes } from "node:crypto";
import { Glob } from "bun";
import { hapusDatabaseUjiLokal, siapkanDatabaseUjiLokal } from "../tests/helpers/database-uji";

const BATAS_MS = Number(process.env.MENARA_TEST_TIMEOUT_MS ?? 10 * 60 * 1000);
const POLA_INTEGRASI = "tests/**/*.integration.test.ts";

type Lane = "unit" | "integration";

async function jalankan(args: string[], env: Record<string, string | undefined>): Promise<number> {
  const proc = Bun.spawn(["bun", "test", "--isolate", ...args], {
    env: { ...process.env, ...env },
    stdio: ["inherit", "inherit", "inherit"],
    timeout: BATAS_MS,
    killSignal: "SIGKILL",
  });
  const kode = await proc.exited;
  if (proc.signalCode) {
    console.error(`[test] dihentikan setelah ${BATAS_MS}ms (${proc.signalCode}); kemungkinan berkas hang.`);
    return 124;
  }
  return kode;
}

/** Argumen berawalan `-` adalah opsi (bentuk `--opsi=nilai`); sisanya path berkas. */
const adaPath = (extra: string[]) => extra.some((a) => !a.startsWith("-"));

async function unit(extra: string[]): Promise<number> {
  return jalankan(["--path-ignore-patterns", POLA_INTEGRASI, ...extra, ...(adaPath(extra) ? [] : ["tests/"])], {
    // Tanpa nilai ini safeTestDatabaseUrl() melempar: test DB yang salah letak gagal, bukan skip.
    MENARA_TEST_PROJECT: undefined,
  });
}

async function integration(extra: string[]): Promise<number> {
  const runId = randomBytes(8).toString("hex");
  const url = await siapkanDatabaseUjiLokal("", runId);
  if (!url) {
    // Lane integrasi tanpa DB adalah kegagalan, bukan skip hijau.
    console.error("[menara-test-db] TEST_DATABASE_URL kosong: lane integration butuh DB uji (lihat docs/testing.md).");
    return 1;
  }
  try {
    const berkas = adaPath(extra) ? extra : [...extra, ...[...new Glob(POLA_INTEGRASI).scanSync(".")].sort()];
    return await jalankan(berkas, { MENARA_TEST_PROJECT: "integration", MENARA_TEST_DATABASE_URL: url });
  } finally {
    await hapusDatabaseUjiLokal("", runId);
  }
}

const [lane, ...sisa] = process.argv.slice(2);
const extra = sisa[0] === "--" ? sisa.slice(1) : sisa;
const lanes: Record<string, (extra: string[]) => Promise<number>> = {
  unit,
  integration,
  all: async (e) => (await unit(e)) || (await integration([])),
};
if (!lane || !(lane in lanes)) {
  console.error("pemakaian: bun scripts/test.ts <unit|integration|all> [-- argumen bun test]");
  process.exit(2);
}
process.exit(await lanes[lane as Lane | "all"](extra));
