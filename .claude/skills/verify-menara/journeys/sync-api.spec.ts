/**
 * Fitur `sync-api`: SUPER_ADMIN menerbitkan API client lewat UI, lalu
 * konsumen membaca snapshot pegawai dengan Bearer key itu. Efek samping:
 * baris `api_clients` (hash key, scope) dan `last_used_at` terisi.
 */
import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/superadmin.json" });

test("sync-api: terbitkan client di UI lalu baca snapshot dengan Bearer", async ({ page, request }) => {
  const bukti = new Bukti("sync-api");
  const nama = `verify-sync-${Date.now()}`;

  await page.goto("/sistem/api-client");
  await expect(page.getByRole("heading", { name: "API Client", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Terbitkan client" }).click();
  // Dialog dan field Nama belum punya accessible name (lihat Gotchas sync-api.md): pegangan lewat heading dan placeholder.
  const dialog = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Terbitkan API Client" }) });
  await dialog.getByRole("textbox", { name: "mis. suaraku" }).fill(nama);
  await expect(dialog.getByRole("checkbox", { name: "pegawai:read" })).toBeChecked();
  await bukti.layar(page, "01-form", dialog);
  await dialog.getByRole("button", { name: "Terbitkan" }).click();

  const kode = dialog.locator("code");
  await expect(kode).toHaveText(/\S{20,}/);
  const key = (await kode.textContent())!.trim();
  await bukti.layar(page, "02-key-sekali", dialog, [{ nilai: key, lokasi: kode }]);
  await dialog.getByRole("button", { name: "Selesai" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row", { name: new RegExp(nama) })).toBeVisible();

  const tanpaKey = await request.get("/api/sync/v1/pegawai/snapshot");
  expect(tanpaKey.status()).toBe(401);
  const salahKey = await request.get("/api/sync/v1/pegawai/snapshot", { headers: { Authorization: "Bearer salah" } });
  expect(salahKey.status()).toBe(401);
  const snapshot = await request.get("/api/sync/v1/pegawai/snapshot?limit=500", {
    headers: { Authorization: `Bearer ${key}` },
  });
  expect(snapshot.status()).toBe(200);
  const body = (await snapshot.json()) as { success: boolean; data: { id: string }[] } & Record<string, unknown>;
  expect(body.success).toBe(true);
  // Hanya id dan metadata yang masuk bukti; payload pegawai tidak disalin.
  const { data, ...meta } = body;
  bukti.tulis("03-snapshot.json", { status: snapshot.status(), ids: data.map((p) => p.id), meta });

  const [{ jumlah }] = await bukti.db<{ jumlah: number }>(
    "04-pegawai-aktif",
    "SELECT count(*)::int AS jumlah FROM pegawai WHERE deleted_at IS NULL",
  );
  expect(data).toHaveLength(jumlah);

  // lastUsedAt ditulis best-effort setelah respons: tunggu state, bukan sleep.
  await expect
    .poll(async () => {
      const rows = await bukti.db<{ scopes: string[]; last_used_at: Date | null; revoked_at: Date | null; hash_cocok: boolean }>(
        "05-api-client",
        "SELECT name, key_prefix, scopes, created_at, last_used_at, revoked_at, key_hash = $2 AS hash_cocok FROM api_clients WHERE name = $1",
        // Hash, bukan key: parameter query ikut tertulis di bukti.
        [nama, createHash("sha256").update(key).digest("hex")],
      );
      return rows[0]?.hash_cocok === true && rows[0].last_used_at != null && rows[0].revoked_at == null && rows[0].scopes.join() === "pegawai:read";
    })
    .toBe(true);

  await page.reload();
  await bukti.layar(page, "06-daftar-client", page.getByRole("table"));
});
