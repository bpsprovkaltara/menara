import path from "node:path";
import { afterEach, expect, it } from "bun:test";
import { stubEnv, unstubAllEnvs } from "./helpers/bun-compat";

afterEach(() => {
  unstubAllEnvs();
});

it("mode image mempertahankan DB E2E eksplisit untuk pemeriksaan efek samping worker", async () => {
  stubEnv("E2E_BASE_URL", "http://127.0.0.1:3001");
  stubEnv("E2E_DATABASE_URL", "postgresql://uji@127.0.0.1:5432/menara_ci_e2e_test");
  stubEnv("TEST_RUN_ID", "0123456789abcdef");
  const { default: config } = await import("../playwright.config");

  expect(config.webServer).toBeUndefined();
  expect(config.use?.baseURL).toBe("http://127.0.0.1:3001");
  expect(process.env.E2E_DATABASE_URL).toBe("postgresql://uji@127.0.0.1:5432/menara_ci_e2e_test");
});

it("output dua run terpisah dan pembersihannya tidak mencakup bukti verify", async () => {
  stubEnv("E2E_BASE_URL", "http://127.0.0.1:3001");
  stubEnv("TEST_RUN_ID", "0123456789abcdef");
  const pertama = (await import("../playwright.config")).default.outputDir!;
  stubEnv("TEST_RUN_ID", "fedcba9876543210");
  // bun:test tanpa vi.resetModules: query string membuat instance modul baru.
  const spesifier = "../playwright.config.ts?run=2";
  const kedua = ((await import(spesifier)) as typeof import("../playwright.config")).default.outputDir!;

  expect(path.resolve(pertama)).not.toBe(path.resolve(kedua));
  for (const output of [pertama, kedua]) {
    expect(path.relative(path.resolve(output), path.resolve("test-results/verify"))).toMatch(/^\.\.\//);
  }
});
