import type { Page, TestInfo } from "@playwright/test";
import { expect, test } from "./import-journey";
import * as XLSX from "@e965/xlsx";
import { Client } from "pg";
import { berkasStatus } from "./langkah";

const nips = ["209901012099019001", "209901012099019002"];
const names = ["Pegawai Cutover Satu", "Pegawai Cutover Dua"];
const mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

test.use({ storageState: berkasStatus("superadmin@test.local") });

async function query(sql: string, params: unknown[] = []) {
  const value = process.env.E2E_DATABASE_URL;
  if (!value) throw new Error("E2E_DATABASE_URL wajib untuk perjalanan impor");
  const url = new URL(value);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host") || !/^[a-z0-9_]+_test$/.test(decodeURIComponent(url.pathname.slice(1)))) {
    throw new Error("Perjalanan impor hanya memakai Postgres lokal *_test");
  }
  const db = new Client({ connectionString: value });
  await db.connect();
  try { return (await db.query(sql, params)).rows; } finally { await db.end(); }
}

function roster(count = 2): Buffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(nips.slice(0, count).map((nip, index) => ({
    NIP: nip, Nama: names[index], Jabatan: "Statistisi Ahli Pertama", Wilayah: "Prov. Kalimantan Utara",
    "Gol.Akhir": "III/a", Status: "PNS", Username: `cutover.${index + 1}`, "TMT CPNS": "2020-01-01", "TMT Jabatan": "2024-01-01",
  }))), "Pegawai");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}

function abk(): Buffer {
  const workbook = XLSX.utils.book_new();
  for (const kode of ["6500", "6501", "6502", "6503", "6504", "6571"]) {
    const jumlah = kode === "6500" ? 2 : 0;
    const rows: Array<Array<string | number | null>> = [
      ["ABK sintetis perjalanan impor"], [], [], [], [],
      [1, "Statistisi Ahli Pertama", kode === "6500" ? names[0] : null, null, jumlah, 0, 0, jumlah, 0, 0, jumlah, 0, 0, jumlah, 0, 0],
    ];
    if (kode === "6500") rows.push([null, null, names[1]]);
    rows.push(["JU MLAH"]);
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), kode);
  }
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
}

async function evidence(page: Page, info: TestInfo, name: string) {
  await page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true });
  await info.attach(`${name}.aria`, { body: await page.locator("main").ariaSnapshot(), contentType: "text/plain" });
}

async function importRoster(page: Page, buffer: Buffer, full = false) {
  await page.goto("/pegawai");
  await page.getByRole("button", { name: "Import Excel", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('input[type="file"]').setInputFiles({ name: "cutover-pegawai.xlsx", mimeType, buffer });
  if (full) await dialog.getByRole("radio", { name: /Snapshot penuh/ }).check();
  const response = page.waitForResponse((value) => value.url().endsWith("/pegawai/sync/preview") && value.request().method() === "POST");
  await dialog.getByRole("button", { name: "Preview", exact: true }).click();
  const preview = await response;
  expect(preview.ok()).toBe(true);
  const body = await preview.json();
  if (full) {
    expect(body.data.summary.employeeDeactivations).toBe(1);
    await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeDisabled();
    await dialog.getByRole("checkbox", { name: /Saya memahami/ }).check();
  }
  await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
  await expect(dialog.getByText("Sinkronisasi selesai.")).toBeVisible();
}

test("reference-only installation is filled exclusively through UI and preserves Sync tombstones", async ({ page }, info) => {
  expect(await query("SELECT (SELECT count(*)::int FROM pegawai) AS pegawai, (SELECT count(*)::int FROM formasi_jabatan) AS formasi, (SELECT count(*)::int FROM kebutuhan_pegawai) AS kebutuhan")).toEqual([{ pegawai: 0, formasi: 0, kebutuhan: 0 }]);
  const references = await query("SELECT (SELECT count(*)::int FROM jabatan) AS jabatan, (SELECT count(*)::int FROM unit_kerja WHERE kode_bps IS NOT NULL) AS satker");
  expect(references[0].jabatan).toBeGreaterThan(0);
  expect(references[0].satker).toBe(6);
  await page.goto("/perencanaan");
  await expect(page.getByText("ABK belum diimpor", { exact: true })).toBeVisible();
  await evidence(page, info, "01-belum-diimpor");

  await importRoster(page, roster());
  const employees = await query("SELECT nip, jabatan_id IS NOT NULL AS kanonis FROM pegawai WHERE deleted_at IS NULL ORDER BY nip");
  expect(employees).toEqual(nips.map((nip) => ({ nip, kanonis: true })));
  await page.goto("/perencanaan");
  await expect(page.getByText("ABK belum diimpor", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Import ABK", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator('input[type="file"]').setInputFiles({ name: "cutover-abk.xlsx", mimeType, buffer: abk() });
  const previewResponse = page.waitForResponse((value) => value.url().endsWith("/import/abk/preview") && value.request().method() === "POST");
  await dialog.getByRole("button", { name: "Preview", exact: true }).click();
  const preview = await previewResponse;
  expect(preview.ok()).toBe(true);
  expect((await preview.json()).data).toMatchObject({ canApply: true, summary: { exactMatches: 2, createAssignments: 2 } });
  await evidence(page, info, "02-abk-preview");
  await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
  await expect(dialog.getByText("Import selesai diterapkan.")).toBeVisible();
  // The message stays until the user closes the dialog; only then does the page load the data.
  await dialog.getByRole("button", { name: "Tutup", exact: true }).first().click();
  await expect(page.getByText("ABK belum diimpor", { exact: true })).toHaveCount(0);
  expect(await query("SELECT count(*)::int AS penugasan FROM penugasan_jabatan WHERE tgl_selesai IS NULL")).toEqual([{ penugasan: 2 }]);
  await page.goto("/perencanaan?tahun=2026");
  await expect(page.getByText("ABK belum diimpor", { exact: true })).toHaveCount(0);
  await expect(page.getByText("100% terpenuhi", { exact: false }).first()).toBeVisible();
  await evidence(page, info, "03-perencanaan-terisi");

  await page.goto("/sistem/api-client");
  await page.getByRole("button", { name: "Terbitkan client" }).click();
  const clientDialog = page.getByRole("dialog");
  await clientDialog.getByRole("textbox", { name: "Nama", exact: true }).fill("konsumen-cutover-sintetis");
  await clientDialog.getByRole("button", { name: "Terbitkan", exact: true }).click();
  const keyElement = clientDialog.locator("code");
  await expect(keyElement).toHaveText(/\S{20,}/);
  const key = (await keyElement.textContent())!.trim();
  const headers = { Authorization: `Bearer ${key}` };
  const beforeResponse = await page.request.get("/api/sync/v1/pegawai/snapshot?limit=1000", { headers });
  expect(beforeResponse.ok()).toBe(true);
  const before = await beforeResponse.json();
  expect(before.data.map((row: { nip: string }) => row.nip).sort()).toEqual(nips);

  await importRoster(page, roster(1), true);
  const removed = await query("SELECT status, deleted_at IS NOT NULL AS deleted FROM pegawai WHERE nip = $1", [nips[1]]);
  expect(removed).toEqual([{ status: "NON_AKTIF", deleted: true }]);
  expect(await query("SELECT count(*)::int AS historis FROM penugasan_jabatan a JOIN pegawai p ON p.id = a.pegawai_id WHERE p.nip = $1", [nips[1]])).toEqual([{ historis: 1 }]);
  const deltaResponse = await page.request.get(`/api/sync/v1/pegawai/changes?since=${before.cursor}&limit=1000`, { headers });
  expect(deltaResponse.ok()).toBe(true);
  const delta = await deltaResponse.json();
  expect(delta.data).toContainEqual(expect.objectContaining({ action: "DELETE", pegawai: expect.objectContaining({ nip: nips[1], deleted: true }) }));
  const afterResponse = await page.request.get("/api/sync/v1/pegawai/snapshot?limit=1000", { headers });
  expect(afterResponse.ok()).toBe(true);
  expect((await afterResponse.json()).data.map((row: { nip: string }) => row.nip)).toEqual([nips[0]]);
  await evidence(page, info, "04-snapshot-applique");
});
