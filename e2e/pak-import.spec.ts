import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { berkasStatus } from "./langkah";

const fixture = path.join(__dirname, "../tests/fixtures/pak-sintetis.xlsx");
const hash = createHash("sha256").update(readFileSync(fixture)).digest("hex");
const ids = [randomUUID(), randomUUID()];
const nips = ["111111111111111111", "222222222222222222"];

async function withDatabase<T>(work: (db: Client) => Promise<T>): Promise<T> {
  const url = process.env.E2E_DATABASE_URL;
  if (!url || !/^[a-z0-9_]+_test$/.test(new URL(url).pathname.slice(1))) {
    throw new Error("PAK journey requires E2E_DATABASE_URL for a disposable *_test database");
  }
  const db = new Client({ connectionString: url });
  await db.connect();
  try { return await work(db); } finally { await db.end(); }
}

test.use({ storageState: berkasStatus("admin@test.local") });

test.beforeAll(async () => {
  await withDatabase(async (db) => {
    const unit = await db.query("SELECT id FROM unit_kerja WHERE deleted_at IS NULL ORDER BY id LIMIT 1");
    const golongan = await db.query("SELECT id FROM golongan WHERE kode = 'III/a' AND jenis = 'PNS'");
    if (!unit.rows[0] || !golongan.rows[0]) throw new Error("Seed referensi E2E belum lengkap");
    for (const [index, id] of ids.entries()) {
      await db.query(`INSERT INTO pegawai
        (id, unit_kerja_id, nip, nama_lengkap, email, jabatan, jenis_jabatan, golongan, golongan_id, tanggal_masuk, updated_at)
        VALUES ($1, $2, $3, $4, $5, 'Statistisi Ahli Pertama', 'FUNGSIONAL', 'III/a', $6, '2020-01-01', NOW())`,
      [id, unit.rows[0].id, nips[index], index === 0 ? "Alpha, S.Tr.Stat." : "Beta, S.Tr.Stat.", `pak-${id}@test.local`, golongan.rows[0].id]);
    }
  });
});

test.afterAll(async () => {
  await withDatabase(async (db) => {
    await db.query("DELETE FROM audit_log WHERE entity = 'penetapan_pak' AND entity_id IN (SELECT id FROM penetapan_pak WHERE pegawai_id = ANY($1::text[]))", [ids]);
    await db.query("DELETE FROM penetapan_pak WHERE pegawai_id = ANY($1::text[])", [ids]);
    await db.query("DELETE FROM pak_import_batch WHERE file_sha256 = $1", [hash]);
    await db.query("DELETE FROM pegawai WHERE id = ANY($1::text[])", [ids]);
  });
});

test("admin previews, applies and safely replays the committed synthetic PAK workbook", async ({ page }) => {
  await page.goto("/kenaikan-pangkat");
  await page.getByRole("button", { name: "Import PAK", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeDisabled();
  await dialog.locator('input[type="file"]').setInputFiles(fixture);
  const previewResponse = page.waitForResponse((response) => response.url().endsWith("/api/v1/import/pak/preview") && response.request().method() === "POST");
  await dialog.getByRole("button", { name: "Preview", exact: true }).click();
  const preview = await previewResponse;
  expect(preview.ok()).toBe(true);
  expect((await preview.json()).data).toMatchObject({ canApply: true, summary: { creates: 2, validAnchors: 2, rejected: 0, conflicts: 0 } });
  await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeEnabled();
  const applyResponse = page.waitForResponse((response) => response.url().endsWith("/api/v1/import/pak/apply") && response.request().method() === "POST");
  await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
  const applied = await applyResponse;
  expect(applied.ok()).toBe(true);
  expect((await applied.json()).data).toMatchObject({ applied: true, imported: 2, alreadyApplied: false });
  await expect(dialog.getByText("Import selesai diterapkan.", { exact: true })).toBeVisible();
  const persisted = await withDatabase((db) => db.query(`SELECT p.nilai_ak_kumulatif, p.target_ak_snapshot, p.sumber_data, b.status
    FROM penetapan_pak p JOIN pak_import_batch b ON b.id = p.import_batch_id
    WHERE b.file_sha256 = $1 ORDER BY p.source_row`, [hash]));
  expect(persisted.rows).toEqual([
    { nilai_ak_kumulatif: 50, target_ak_snapshot: 50, sumber_data: "EXCEL_IMPORT", status: "APPLIED" },
    { nilai_ak_kumulatif: 90, target_ak_snapshot: 50, sumber_data: "EXCEL_IMPORT", status: "APPLIED" },
  ]);
  const replayPreview = page.waitForResponse((response) => response.url().endsWith("/api/v1/import/pak/preview") && response.request().method() === "POST");
  await dialog.getByRole("button", { name: "Preview", exact: true }).click();
  expect((await (await replayPreview).json()).data).toMatchObject({ canApply: true, summary: { creates: 0, unchanged: 2, existingBatchStatus: "APPLIED" } });
  await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeEnabled();
  await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
  await expect(dialog.getByText("File sudah pernah diterapkan; database tidak berubah.", { exact: true })).toBeVisible();
  const counts = await withDatabase((db) => db.query(`SELECT
    (SELECT COUNT(*)::int FROM penetapan_pak WHERE import_batch_id = b.id) AS anchors,
    (SELECT COUNT(*)::int FROM audit_log WHERE entity = 'penetapan_pak' AND entity_id IN
      (SELECT id FROM penetapan_pak WHERE import_batch_id = b.id)) AS audits
    FROM pak_import_batch b WHERE b.file_sha256 = $1`, [hash]));
  expect(counts.rows).toEqual([{ anchors: 2, audits: 2 }]);
});
