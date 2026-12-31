/**
 * Dua browser worker berperan sama berpindah profil lewat UI.
 * Akun ditanam `e2e/tanam-worker.ts`. Tiap tes mengembalikan profil ke ADMIN.
 */
import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Client } from "pg";
import { AKUN_UJI, TEST_PASSWORD, akunWorker } from "../prisma/akun-uji";
import { masuk } from "./langkah";

const runId = process.env.TEST_RUN_ID ?? "";
const dasar = AKUN_UJI.find((akun) => akun.email === "admin@test.local")!;
const workerA = akunWorker(dasar, { runId, worker: "a" });
const workerB = akunWorker(dasar, { runId, worker: "b" });

async function denganDb<T>(kerja: (db: Client) => Promise<T>): Promise<T> {
  const url = process.env.E2E_DATABASE_URL;
  if (!url) throw new Error("E2E_DATABASE_URL kosong");
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    return await kerja(db);
  } finally {
    await db.end();
  }
}

async function resetProfil() {
  await denganDb((db) =>
    db.query("UPDATE users SET active_role = 'ADMIN' WHERE email = ANY($1::text[])", [
      [workerA.email, workerB.email],
    ]),
  );
}

async function peran(email: string) {
  const hasil = await denganDb((db) => db.query("SELECT active_role FROM users WHERE email = $1", [email]));
  return hasil.rows[0]?.active_role as string | undefined;
}

type Label = "Admin" | "Kepala" | "Pegawai";

/** Kartu akun menyebut nama dan peran aktif; peran baru tampil setelah switchRoleAction tersimpan dan halaman dirender ulang. */
const kartuAkun = (page: Page, label: Label) => page.locator('[data-slot="sidebar-account"]').getByRole("button", { name: new RegExp(`${label}$`) });

async function gantiPeran(page: Page, label: Label) {
  await kartuAkun(page, "Admin").click();
  await page.getByRole("menuitemradio", { name: label, exact: true }).click();
}

async function tungguAktif(page: Page, label: Label) {
  await expect(kartuAkun(page, label)).toBeVisible();
}

async function halaman(browser: Browser, email: string): Promise<{ page: Page; tutup: () => Promise<void> }> {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => localStorage.setItem("menara.sidebarCollapsed.v1", "false"));
  const page = await ctx.newPage();
  await masuk(page, email, TEST_PASSWORD);
  await expect(page).not.toHaveURL(/\/login/);
  await page.goto("/dashboard");
  return { page, tutup: () => ctx.close() };
}

test.describe("isolasi worker lewat UI", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(() => {
    const url = process.env.E2E_DATABASE_URL;
    if (!url) throw new Error("E2E_DATABASE_URL kosong");
    execFileSync("bun", ["e2e/tanam-worker.ts"], {
      env: { ...process.env, DATABASE_URL: url, TEST_RUN_ID: runId },
      stdio: "inherit",
    });
  });

  test.beforeEach(resetProfil);

  test("perpindahan bersamaan tetap milik masing-masing", async ({ browser }) => {
    const [a, b] = await Promise.all([halaman(browser, workerA.email), halaman(browser, workerB.email)]);
    try {
      await Promise.all([
        gantiPeran(a.page, "Pegawai"),
        gantiPeran(b.page, "Kepala"),
      ]);
      await expect(a.page).toHaveURL(/\/saya$/);
      await tungguAktif(b.page, "Kepala");
      await expect(b.page).toHaveURL(/\/dashboard$/);
      expect(await peran(workerA.email)).toBe("PEGAWAI");
      expect(await peran(workerB.email)).toBe("KEPALA");
    } finally {
      await Promise.all([a.tutup(), b.tutup()]);
    }
  });

  test("setelah reset, urutan sebaliknya tidak membawa sisa tes sebelumnya", async ({ browser }) => {
    const [a, b] = await Promise.all([halaman(browser, workerA.email), halaman(browser, workerB.email)]);
    try {
      await Promise.all([
        gantiPeran(a.page, "Kepala"),
        gantiPeran(b.page, "Pegawai"),
      ]);
      await tungguAktif(a.page, "Kepala");
      await expect(a.page).toHaveURL(/\/dashboard$/);
      await expect(b.page).toHaveURL(/\/saya$/);
      expect(await peran(workerA.email)).toBe("KEPALA");
      expect(await peran(workerB.email)).toBe("PEGAWAI");
    } finally {
      await Promise.all([a.tutup(), b.tutup()]);
    }
  });
});
