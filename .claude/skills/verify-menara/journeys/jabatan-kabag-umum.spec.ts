/**
 * Fitur `jabatan-kabag-umum`: ADMIN menunjuk jabatan Kepala Bagian Umum pada satker
 * provinsi lewat profil unit kerja; efeknya tersimpan di `unit_kerja` dan audit log.
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

test("jabatan-kabag-umum: tunjuk jabatan pada satker provinsi", async ({ page }) => {
  const bukti = new Bukti("jabatan-kabag-umum");
  const [unit] = await bukti.db<{ id: string }>("01-sebelum", "SELECT id, jabatan_kabag_umum_id FROM unit_kerja WHERE kode_bps = '6500' AND deleted_at IS NULL");

  await page.goto(`/unit-kerja/${unit.id}`);
  await expect(page.getByText("Jabatan Kepala Bagian Umum")).toBeVisible();
  await expect(page.getByText("Belum ditentukan", { exact: true })).toBeVisible();
  await bukti.layar(page, "02-belum-ditentukan");

  await page.getByRole("button", { name: "Atur Jabatan Kabag Umum" }).click();
  await page.getByRole("combobox", { name: "Jabatan" }).click();
  await page.getByRole("option", { name: "Statistisi Ahli Muda" }).click();
  await page.getByRole("button", { name: "Simpan" }).click();
  await expect(page.getByText("Belum ditentukan", { exact: true })).toBeHidden();
  const [setelah] = await bukti.db<{ nama: string }>(
    "03-tersimpan",
    "SELECT j.nama FROM unit_kerja u JOIN jabatan j ON j.id = u.jabatan_kabag_umum_id WHERE u.id = $1",
    [unit.id],
  );
  expect(setelah.nama).toBe("Statistisi Ahli Muda");
  await bukti.db("04-audit", "SELECT entity, action FROM audit_log WHERE entity_id = $1 ORDER BY occurred_at", [unit.id]);
  await bukti.layar(page, "05-sesudah");
});
