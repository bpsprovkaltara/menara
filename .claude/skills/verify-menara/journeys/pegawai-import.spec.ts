import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import * as XLSX from "@e965/xlsx";
import { Bukti } from "./bukti";

const nip = "209901012099011059";
const fixture = "tests/fixtures/pegawai-impor.xlsx";
const wilayah: Record<string, string> = { "6500": "Prov. Kalimantan Utara", "6501": "Kab. Malinau", "6502": "Kab. Bulungan", "6503": "Kab. Tana Tidung", "6504": "Kab. Nunukan", "6571": "Kota Tarakan" };

function workbookAtUploadLimit(): Buffer {
  const workbook = XLSX.read(readFileSync(fixture));
  workbook.Props = { ...workbook.Props, Comments: "x" };
  const options = { type: "buffer", bookType: "xlsx", compression: false } as const;
  const overhead = (XLSX.write(workbook, options) as Buffer).length - 1;
  workbook.Props.Comments = "x".repeat(20 * 1024 * 1024 - overhead);
  return XLSX.write(workbook, options) as Buffer;
}

test.use({ storageState: "e2e/.auth/admin.json" });

async function bukaImpor(page: Page) {
  await page.goto("/pegawai");
  await page.getByRole("button", { name: "Import Excel", exact: true }).click();
  return page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Sinkronisasi Pegawai" }) });
}

test("pegawai-import: Gabung aman UI, konfirmasi Snapshot penuh, dan tombstone publik", async ({ page, browser }) => {
  const bukti = new Bukti("pegawai-import");
  const baseline = await bukti.db<{ nip: string; nama: string; jabatan: string; golongan: string; kode: string }>("01-roster-semula", "SELECT p.nip, p.nama_lengkap AS nama, p.jabatan, p.golongan, u.kode_bps AS kode FROM pegawai p JOIN unit_kerja u ON u.id = p.unit_kerja_id WHERE p.deleted_at IS NULL ORDER BY p.nip");
  expect(baseline.length).toBeGreaterThan(0);
  const dialog = await bukaImpor(page);
  await expect(dialog.getByRole("radio", { name: /Snapshot penuh/ })).toHaveCount(0);
  const atLimit = workbookAtUploadLimit();
  expect(atLimit.length).toBe(20 * 1024 * 1024);
  await dialog.locator('input[type="file"]').setInputFiles({ name: "pegawai-impor.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: atLimit });
  await dialog.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeEnabled();
  await bukti.layar(page, "02-preview-gabung", dialog);
  const denied = await page.request.post("/api/v1/pegawai/sync/preview", { multipart: { mode: "FULL_SNAPSHOT", file: { name: "pegawai-impor.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: readFileSync(fixture) } } });
  expect(denied.status()).toBe(403);
  await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
  await expect(dialog.getByText("Sinkronisasi selesai.")).toBeVisible();
  await bukti.layar(page, "03-gabung-diterapkan", dialog);
  const [{ jumlah }] = await bukti.db<{ jumlah: number }>("04-gabung-tersimpan", "SELECT count(*)::int AS jumlah FROM pegawai WHERE deleted_at IS NULL");
  expect(jumlah).toBe(baseline.length + 1);

  // Berkas snapshot mempertahankan seluruh demo semula, menghilangkan hanya fixture baru.
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(baseline.map((row) => ({ NIP: row.nip, Nama: row.nama, Jabatan: row.jabatan, Wilayah: wilayah[row.kode], "Gol.Akhir": row.golongan }))), "Pegawai");
  const full = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
  const superContext = await browser.newContext({ storageState: "e2e/.auth/superadmin.json" });
  try {
    const superPage = await superContext.newPage();
    await superPage.goto("/sistem/api-client");
    await superPage.getByRole("button", { name: "Terbitkan client" }).click();
    const clientDialog = superPage.getByRole("dialog").filter({ has: superPage.getByRole("heading", { name: "Terbitkan API Client" }) });
    await clientDialog.getByRole("textbox", { name: "Nama", exact: true }).fill(`verify-import-${Date.now()}`);
    await clientDialog.getByRole("button", { name: "Terbitkan", exact: true }).click();
    const code = clientDialog.locator("code");
    await expect(code).toHaveText(/\S{20,}/);
    const key = (await code.textContent())!.trim();
    await bukti.layar(superPage, "05-client-terbit", clientDialog, [{ nilai: key, lokasi: code }]);
    await clientDialog.getByRole("button", { name: "Selesai", exact: true }).click();
    const headers = { Authorization: `Bearer ${key}` };
    const before = await (await superPage.request.get("/api/sync/v1/pegawai/snapshot?limit=1000", { headers })).json();
    expect(before.data.some((row: { nip: string }) => row.nip === nip)).toBe(true);
    const fullDialog = await bukaImpor(superPage);
    await fullDialog.locator('input[type="file"]').setInputFiles({ name: "snapshot-sintetis.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: full });
    await fullDialog.getByRole("radio", { name: /Snapshot penuh/ }).check();
    const previewResponse = superPage.waitForResponse((response) => response.url().endsWith("/pegawai/sync/preview") && response.request().method() === "POST");
    await fullDialog.getByRole("button", { name: "Preview", exact: true }).click();
    const preview = await (await previewResponse).json();
    expect(preview.data.summary.employeeDeactivations).toBe(1);
    const apply = fullDialog.getByRole("button", { name: "Terapkan", exact: true });
    await expect(apply).toBeDisabled();
    await bukti.layar(superPage, "06-konfirmasi-wajib", fullDialog);
    await fullDialog.getByRole("checkbox", { name: /Saya memahami/ }).check();
    await apply.click();
    await expect(fullDialog.getByText("Sinkronisasi selesai.")).toBeVisible();
    await bukti.layar(superPage, "07-snapshot-diterapkan", fullDialog);
    const rows = await bukti.db<{ status: string; deleted: boolean }>("08-soft-delete", "SELECT status, deleted_at IS NOT NULL AS deleted FROM pegawai WHERE nip = $1", [nip]);
    expect(rows).toEqual([{ status: "NON_AKTIF", deleted: true }]);
    const delta = await (await superPage.request.get(`/api/sync/v1/pegawai/changes?since=${before.cursor}&limit=1000`, { headers })).json();
    expect(delta.data).toContainEqual(expect.objectContaining({ action: "DELETE", pegawai: expect.objectContaining({ nip, deleted: true }) }));
    const after = await (await superPage.request.get("/api/sync/v1/pegawai/snapshot?limit=1000", { headers })).json();
    expect(after.data.some((row: { nip: string }) => row.nip === nip)).toBe(false);
    expect(after.data).toHaveLength(baseline.length);
    bukti.tulis("09-sync-consistency.json", { tombstones: delta.data.filter((row: { action: string }) => row.action === "DELETE").length, snapshotCount: after.data.length });
  } finally {
    await superContext.close();
  }
});
