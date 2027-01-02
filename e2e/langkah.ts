import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { Client } from "pg";

export function berkasStatus(email: string): string {
  const nama = email.split("@")[0]?.replaceAll("+", "_");
  if (!nama) throw new Error("Email akun uji ditolak");
  const runId = process.env.TEST_RUN_ID;
  if (!runId) return path.join(__dirname, ".auth", `${nama}.json`);
  if (!/^[a-f0-9]{16}$/.test(runId)) throw new Error("TEST_RUN_ID tidak valid");
  return path.join(__dirname, ".auth", runId, `${nama}.json`);
}

export async function masuk(page: Page, email: string, sandi: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(sandi);
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
}

/** Query ke DB E2E sekali pakai: prasyarat, pemulihan, dan bukti efek samping. Menolak DB selain lokal `*_test`. */
export async function kueri<T extends Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  const nilai = process.env.E2E_DATABASE_URL;
  if (!nilai) throw new Error("E2E_DATABASE_URL kosong");
  const url = new URL(nilai);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host") || !/^[a-z0-9_]+_test$/.test(url.pathname.slice(1))) {
    throw new Error("Query E2E hanya boleh memakai Postgres lokal *_test");
  }
  const db = new Client({ connectionString: nilai });
  await db.connect();
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.end();
  }
}

/** DatePicker design system tidak bisa di-`fill`: buka grup bernama, lalu pilih hari di bulan yang tampil (atau bulan lalu). */
export async function pilihTanggal(page: Page, grup: string, hari: number, bulanLalu = false): Promise<void> {
  await page.getByRole("group", { name: grup }).getByRole("button").first().click();
  const kalender = page.getByRole("dialog").filter({ has: page.getByRole("grid") });
  if (bulanLalu) await kalender.getByRole("button", { name: /previous|sebelum/i }).click();
  await kalender.getByRole("grid").getByRole("button").filter({ hasText: new RegExp(`^${hari}$`) }).first().click();
  await page.keyboard.press("Escape");
  await expect(kalender).toHaveCount(0);
}
