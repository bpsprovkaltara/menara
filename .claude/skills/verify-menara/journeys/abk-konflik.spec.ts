import { expect, test } from "@playwright/test";
import * as XLSX from "@e965/xlsx";
import { Bukti } from "./bukti";
import { abkConflictRoster, syntheticAbkConflictBuffer } from "../../../../tests/fixtures/abk-konflik";

test.use({ storageState: "e2e/.auth/admin.json" });

test("abk-konflik: UI preview/apply, idempotensi, koreksi sah dan riwayat", async ({ page }) => {
  const bukti = new Bukti("abk-konflik");
  const units = await bukti.db<{ id: string; kode_bps: string }>("01-satker", "SELECT id, kode_bps FROM unit_kerja WHERE deleted_at IS NULL AND kode_bps IS NOT NULL");
  const unit = (code: string) => units.find((u) => u.kode_bps === code)!.id;
  const employeeIds: string[] = [];
  for (const [index, row] of abkConflictRoster.entries()) {
    const created = await page.request.post("/api/v1/pegawai", { data: {
      nip: row.nip, namaLengkap: row.nama, email: `abk57-${Date.now()}-${index}@test.local`,
      unitKerjaId: unit(index === 0 || index === 3 ? "6504" : index === 2 ? "6502" : "6500"),
      jabatan: "Pengolah Data", jenisJabatan: "PELAKSANA", golongan: "III/a",
      statusKepegawaian: index === 3 ? "PNS_TB" : "PNS", tanggalMasuk: "2020-01-01",
    } });
    expect(created.ok()).toBeTruthy();
    employeeIds.push((await created.json()).data.id);
  }
  // The conflict journey is independent of name mapping CRUD (#61).
  const workbook = XLSX.read(syntheticAbkConflictBuffer(), { type: "buffer" });
  workbook.Sheets["6500"].C9 = { t: "s", v: "Uji Ejaan ABK" };
  const upload = { name: "abk-konflik.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer };

  async function applyUpload(step: string) {
    await page.goto("/perencanaan");
    await page.getByRole("button", { name: "Import ABK", exact: true }).click();
    const dialog = page.getByRole("dialog");
    // FileUpload hides the native input behind its accessible drop zone.
    await dialog.locator('input[type="file"]').setInputFiles(upload);
    const previewResponse = page.waitForResponse((r) => r.url().endsWith("/api/v1/import/abk/preview") && r.request().method() === "POST");
    await dialog.getByRole("button", { name: "Preview", exact: true }).click();
    const preview = await previewResponse;
    expect(preview.ok()).toBeTruthy();
    const previewBody = await preview.json();
    expect(previewBody.data.summary.satkerConflicts).toBe(1);
    expect(JSON.stringify(previewBody)).not.toContain(abkConflictRoster[0].nip);
    await expect(dialog.getByRole("button", { name: "Terapkan", exact: true })).toBeEnabled();
    await bukti.layar(page, `${step}-preview`);
    await dialog.getByRole("button", { name: "Terapkan", exact: true }).click();
    await expect(dialog.getByText(/Import selesai diterapkan\.|File sudah pernah diterapkan; database tidak berubah\./)).toBeVisible();
    await bukti.layar(page, `${step}-apply`);
    await dialog.getByRole("button", { name: "Tutup", exact: true }).last().click();
  }

  await applyUpload("02");
  const recapBefore = await page.request.get(`/api/v1/dashboard/rekap-abk?satkerId=${unit("6504")}&tahun=2026`);
  expect(recapBefore.ok()).toBeTruthy();
  expect((await recapBefore.json()).data.rekap.total).toMatchObject({ konflik: 1, existingAktual: 0 });
  await page.goto(`/perencanaan/peta-jabatan?satkerId=${unit("6504")}&tahun=2026&status=KONFLIK`);
  await expect(page.getByText(abkConflictRoster[0].nama, { exact: true })).toBeVisible();
  await bukti.layar(page, "03-konflik-aktif");
  const before = await bukti.db<{ id: string; active: boolean; jumlah: number }>("04-asal", "SELECT o.id, o.active, count(h.id)::int AS jumlah FROM abk_conflict_observation o JOIN abk_conflict_transition h ON h.observation_id = o.id WHERE o.pegawai_id = $1 GROUP BY o.id", [employeeIds[0]]);
  expect(before).toHaveLength(1);
  expect(before[0]).toMatchObject({ active: true, jumlah: 1 });
  await applyUpload("05-impor-ulang");
  expect(await bukti.db("06-idempoten", "SELECT id FROM abk_conflict_observation WHERE pegawai_id = $1", [employeeIds[0]])).toHaveLength(1);

  // Normal authorized correction endpoint, not a fixture setter or SQL write.
  const corrected = await page.request.patch(`/api/v1/pegawai/${employeeIds[0]}`, { data: { unitKerjaId: unit("6500") } });
  expect(corrected.ok()).toBeTruthy();
  await page.goto(`/perencanaan/peta-jabatan?satkerId=${unit("6500")}&tahun=2026&status=KONFLIK`);
  await expect(page.getByText(abkConflictRoster[0].nama, { exact: true })).toHaveCount(0);
  await bukti.layar(page, "07-konflik-selesai");
  const recapAfter = await page.request.get(`/api/v1/dashboard/rekap-abk?satkerId=${unit("6500")}&tahun=2026`);
  expect(recapAfter.ok()).toBeTruthy();
  expect((await recapAfter.json()).data.rekap.total.konflik).toBe(0);
  const history = await bukti.db<{ active: boolean; reason: string }>("08-riwayat", "SELECT h.active, h.reason FROM abk_conflict_transition h JOIN abk_conflict_observation o ON o.id = h.observation_id WHERE o.pegawai_id = $1 ORDER BY h.id", [employeeIds[0]]);
  expect(history).toEqual([{ active: true, reason: "IMPORT_OBSERVATION" }, { active: false, reason: "EMPLOYEE_CORRECTION" }]);
  const persisted = await bukti.db<{ unit_kerja_id: string; active: boolean }>("09-koreksi-tersimpan", "SELECT p.unit_kerja_id, o.active FROM pegawai p JOIN abk_conflict_observation o ON o.pegawai_id = p.id WHERE p.id = $1", [employeeIds[0]]);
  expect(persisted).toEqual([{ unit_kerja_id: unit("6500"), active: false }]);
});
