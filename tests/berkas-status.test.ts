import path from "node:path";
import { afterEach, describe, expect, it } from "bun:test";
import { AKUN_UJI, akunWorker } from "../prisma/akun-uji";
import { berkasStatus } from "../e2e/langkah";

const admin = AKUN_UJI.find((a) => a.email === "admin@test.local")!;
const runId = "0123456789abcdef";

describe("storage state akun worker", () => {
  const sebelumnya = process.env.TEST_RUN_ID;
  afterEach(() => {
    if (sebelumnya === undefined) delete process.env.TEST_RUN_ID;
    else process.env.TEST_RUN_ID = sebelumnya;
  });

  it("worker dan akun bersama tidak menulis berkas yang sama", () => {
    process.env.TEST_RUN_ID = runId;
    const a = berkasStatus(akunWorker(admin, { runId, worker: "a" }).email);
    const b = berkasStatus(akunWorker(admin, { runId, worker: "b" }).email);
    const bersama = berkasStatus(admin.email);
    expect(a).not.toBe(b);
    expect(a).not.toBe(bersama);
    expect(a).toBe(path.join(__dirname, "../e2e/.auth", runId, "admin_0123456789abcdef-a.json"));
    expect(bersama).toBe(path.join(__dirname, "../e2e/.auth", runId, "admin.json"));

    process.env.TEST_RUN_ID = "fedcba9876543210";
    expect(berkasStatus(admin.email)).not.toBe(bersama);
    delete process.env.TEST_RUN_ID;
    expect(berkasStatus(admin.email)).not.toBe(bersama);
  });
});
