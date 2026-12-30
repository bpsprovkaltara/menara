import path from "node:path";
import type { Page } from "@playwright/test";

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
