import path from "node:path";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("mode image mempertahankan DB E2E eksplisit untuk pemeriksaan efek samping worker", async () => {
  vi.stubEnv("E2E_BASE_URL", "http://127.0.0.1:3001");
  vi.stubEnv("E2E_DATABASE_URL", "postgresql://uji@127.0.0.1:5432/menara_ci_e2e_test");
  vi.stubEnv("TEST_RUN_ID", "0123456789abcdef");
  const { default: config } = await import("../playwright.config");

  expect(config.webServer).toBeUndefined();
  expect(config.use?.baseURL).toBe("http://127.0.0.1:3001");
  expect(process.env.E2E_DATABASE_URL).toBe("postgresql://uji@127.0.0.1:5432/menara_ci_e2e_test");
});

it("output dua run terpisah dan pembersihannya tidak mencakup bukti verify", async () => {
  vi.stubEnv("E2E_BASE_URL", "http://127.0.0.1:3001");
  vi.stubEnv("TEST_RUN_ID", "0123456789abcdef");
  const pertama = (await import("../playwright.config")).default.outputDir!;
  vi.resetModules();
  vi.stubEnv("TEST_RUN_ID", "fedcba9876543210");
  const kedua = (await import("../playwright.config")).default.outputDir!;

  expect(path.resolve(pertama)).not.toBe(path.resolve(kedua));
  for (const output of [pertama, kedua]) {
    expect(path.relative(path.resolve(output), path.resolve("test-results/verify"))).toMatch(/^\.\.\//);
  }
});
