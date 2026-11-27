/**
 * Fitur `sinkronisasi-tim`: ADMIN menekan "Sinkronkan sekarang" (Menara menarik
 * snapshot dari Kinara PALSU, `scripts/fake-kinara.ts`), salinan baca terisi,
 * lalu riwayat tim muncul di profil pegawai. Route cron diuji dengan dan tanpa
 * rahasia. Butuh env launch: KINARA_BASE_URL, KINARA_SYNC_API_KEY, CRON_SECRET
 * (dan CRON_SECRET yang sama di proses Playwright).
 */
import { expect, test } from "@playwright/test";
import { Bukti } from "./bukti";

test.use({ storageState: "e2e/.auth/admin.json" });

const NIP = process.env.VERIFY_KINARA_NIP ?? "199203152014102001";

test("sinkronisasi-tim: sinkronkan sekarang lalu riwayat tim di profil", async ({ page, request }) => {
  const cronSecret = process.env.CRON_SECRET;
  test.skip(!cronSecret, "CRON_SECRET tidak diset pada proses Playwright");
  const bukti = new Bukti("sinkronisasi-tim");

  const [{ jumlah: sebelum }] = await bukti.db<{ jumlah: number }>("01-sebelum", "SELECT count(*)::int AS jumlah FROM kinara_tim_keanggotaan");
  expect(sebelum).toBe(0);

  await page.goto("/sistem/sinkronisasi-tim");
  await expect(page.getByRole("heading", { name: "Sinkronisasi Tim dari Kinara", level: 1 })).toBeVisible();
  await expect(page.getByText("Sinkronisasi belum dikonfigurasi.")).toBeHidden();
  await bukti.layar(page, "02-sebelum-sinkron");

  await page.getByRole("button", { name: "Sinkronkan sekarang" }).click();
  await expect(page.getByText("Sinkronisasi berhasil.")).toBeVisible();
  await bukti.layar(page, "03-setelah-sinkron");

  const baris = await bukti.db<{ nip: string; tim_nama: string; pegawai_id: string | null; is_ketua: boolean }>(
    "04-salinan-baca",
    "SELECT nip, tim_nama, pegawai_id, is_ketua FROM kinara_tim_keanggotaan ORDER BY tim_nama",
  );
  expect(baris.map((b) => b.tim_nama)).toEqual(["Tim Contoh", "Tim Lama"]);
  expect(baris.every((b) => b.nip === NIP && b.pegawai_id)).toBe(true);
  const [state] = await bukti.db<{ status: string; cursor_jenis: string }>("05-keadaan", "SELECT status, cursor_jenis FROM kinara_tim_sync_state");
  expect(state.status).toBe("SUCCESS");
  await bukti.db("06-audit", "SELECT entity, action, after FROM audit_log WHERE entity = 'kinara_tim_sync' ORDER BY occurred_at");

  const pegawaiId = baris[0].pegawai_id!;
  await page.goto(`/pegawai/${pegawaiId}`);
  await expect(page.getByText("Riwayat Tim", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Tim Contoh", { exact: true })).toBeVisible();
  await expect(page.getByText("Tim Lama", { exact: true })).toBeVisible();
  await bukti.layar(page, "07-profil-riwayat-tim");

  // Route cron: tanpa rahasia 401; dengan rahasia memakai pintu yang sama (kini changes).
  expect((await request.post("/api/cron/sinkronisasi-tim")).status()).toBe(401);
  expect((await request.post("/api/cron/sinkronisasi-tim", { headers: { Authorization: "Bearer salah" } })).status()).toBe(401);
  const cron = await request.post("/api/cron/sinkronisasi-tim", { headers: { Authorization: `Bearer ${cronSecret}` } });
  expect(cron.status()).toBe(200);
  const badan = (await cron.json()) as { success: boolean; data: { status: string } };
  bukti.tulis("08-cron.json", { status: cron.status(), success: badan.success, hasil: badan.data.status });
  expect(badan.data.status).toBe("BERHASIL");
  await bukti.db("09-keadaan-setelah-cron", "SELECT status, cursor_jenis, (cursor IS NOT NULL) AS punya_cursor FROM kinara_tim_sync_state");
});
