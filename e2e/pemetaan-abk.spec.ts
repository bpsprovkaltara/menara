import { randomUUID } from "node:crypto";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./import-journey";
import { Client } from "pg";
import { berkasStatus } from "./langkah";

const source = "Uji Pemetaan Ejaan SE";
const pegawaiId = randomUUID();
let satkerId: string;
async function query(sql: string, values: unknown[] = []) {
  const raw = process.env.E2E_DATABASE_URL;
  if (!raw) throw new Error("E2E_DATABASE_URL wajib untuk bukti persistensi");
  const url = new URL(raw);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.searchParams.has("host") || !/^[a-z0-9_]+_test$/.test(url.pathname.slice(1))) throw new Error("DB pemetaan harus disposable lokal *_test");
  const db = new Client({ connectionString: raw });
  await db.connect();
  try { return await db.query(sql, values); } finally { await db.end(); }
}
async function editReason(page: Page, reason: string) {
  await page.getByRole("button", { name: "Ubah", exact: true }).click();
  await page.getByLabel("Alasan pemetaan", { exact: true }).fill(reason);
  await page.getByRole("button", { name: "Simpan pemetaan", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Pemetaan disimpan");
}

test.describe("pemetaan ABK melalui UI", () => {
  test.use({ storageState: berkasStatus("admin@test.local") });

  test.beforeEach(async () => {
    const satker = await query("SELECT id FROM unit_kerja WHERE kode_bps = '6500' AND deleted_at IS NULL");
    if (!satker.rows[0]) throw new Error("Seed referensi satker 6500 diperlukan");
    satkerId = satker.rows[0].id;
    await query("INSERT INTO pegawai (id,unit_kerja_id,nip,nama_lengkap,email,jabatan,jenis_jabatan,golongan,tanggal_masuk,updated_at) VALUES ($1,$2,$3,$4,$5,'Statistisi Ahli Pertama','FUNGSIONAL','III/a','2099-01-01',now())", [pegawaiId, satkerId, "209901012099011061", "Uji Pemetaan", "pemetaan-abk@test.local"]);
  });

  test("kelola → preview kedaluwarsa → preview baru → apply → hapus dengan audit", async ({ page, context }) => {
    test.setTimeout(180_000);
    await page.goto("/perencanaan");
    await page.getByRole("link", { name: "Pemetaan Nama ABK", exact: true }).click();
    await page.getByRole("button", { name: "Tambah pemetaan", exact: true }).click();
    await page.getByLabel("Satker", { exact: true }).click();
    await page.getByRole("option", { name: /^6500\b/ }).click();
    await page.getByLabel("Nama sumber workbook").fill(source);
    await page.getByLabel("Pegawai tujuan").click();
    await page.getByRole("option", { name: /^Uji Pemetaan\b/ }).click();
    await page.getByLabel("Alasan pemetaan", { exact: true }).fill("Ejaan dikonfirmasi secara sintetis");
    await page.getByRole("button", { name: "Simpan pemetaan", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Pemetaan disimpan");
    await expect(page.getByRole("row").filter({ hasText: source })).toContainText("Uji Pemetaan");
    await editReason(page, "Peninjauan kedua sintetis");
    const saved = await query("SELECT id,alasan FROM abk_name_mapping WHERE nama_sumber=$1", [source]);
    expect(saved.rows).toHaveLength(1);
    expect(saved.rows[0].alasan).toBe("Peninjauan kedua sintetis");

    // Import ABK ada di kepala halaman Referensi ABK yang sama.
    await page.getByRole("button", { name: "Import ABK", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('input[type="file"]').setInputFiles(path.resolve("tests/fixtures/abk-pemetaan.xlsx"));
    const previewResponse = page.waitForResponse((r) => r.url().endsWith("/import/abk/preview") && r.request().method() === "POST");
    await dialog.getByRole("button", { name: "Preview", exact: true }).click();
    const preview = await (await previewResponse).json();
    expect(preview.data.summary.overrideMatches).toBe(1);
    expect(preview.data.canApply).toBe(true);
    expect(JSON.stringify(preview)).not.toContain("209901012099011061");
    const other = await context.newPage();
    await other.goto("/perencanaan/pemetaan-nama");
    await editReason(other, "Berubah sesudah preview");
    await other.close();
    await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
    await expect(dialog.getByText(/Buat preview baru sebelum menerapkan ABK/)).toBeVisible();
    expect((await query("SELECT id FROM penugasan_jabatan WHERE pegawai_id=$1", [pegawaiId])).rows).toHaveLength(0);
    await dialog.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeEnabled();
    await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
    await expect(dialog.getByText("Import selesai diterapkan.")).toBeVisible();
    expect((await query("SELECT id FROM penugasan_jabatan WHERE pegawai_id=$1", [pegawaiId])).rows).toHaveLength(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // Sesudah ABK diimpor, pemetaan nama ada di Sistem › Referensi ABK.
    await page.goto("/perencanaan/pemetaan-nama");
    await page.getByRole("button", { name: "Hapus", exact: true }).click();
    await page.getByRole("textbox", { name: /Alasan penghapusan/ }).fill("Selesai diperiksa");
    await page.getByRole("button", { name: "Hapus pemetaan", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Pemetaan dihapus");
    expect((await query("SELECT id FROM abk_name_mapping WHERE id=$1", [saved.rows[0].id])).rows).toHaveLength(0);
    const audits = await query("SELECT action,catatan,actor_id FROM audit_log WHERE entity='abk_name_mapping' AND entity_id=$1 ORDER BY occurred_at", [saved.rows[0].id]);
    expect(audits.rows.map((a) => a.action)).toEqual(["CREATE", "UPDATE", "UPDATE", "DELETE"]);
    expect(audits.rows.every((a) => Boolean(a.actor_id) && Boolean(a.catatan))).toBe(true);
  });
});

for (const email of ["kepala@test.local", "pegawai@test.local"]) {
  test.describe("pemetaan ditolak untuk " + email, () => {
    test.use({ storageState: berkasStatus(email) });

    test("endpoint langsung menolak baca dan semua mutasi", async ({ request }) => {
      const base = "/api/v1/abk-name-mappings";
      expect((await request.get(base)).status()).toBe(403);
      expect((await request.post(base, { data: {} })).status()).toBe(403);
      expect((await request.put(base + "/" + randomUUID(), { data: {} })).status()).toBe(403);
      expect((await request.delete(base + "/" + randomUUID(), { data: { alasan: "Tidak diizinkan" } })).status()).toBe(403);
    });
  });
}
