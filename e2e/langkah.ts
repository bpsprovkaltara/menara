import path from "node:path";
import type { Page } from "@playwright/test";

export function berkasStatus(email: string): string {
  return path.join(__dirname, ".auth", `${email.split("@")[0]}.json`);
}

export async function masuk(page: Page, email: string, sandi: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(sandi);
  await page.getByRole("button", { name: "Masuk ke Sistem" }).click();
}
