/**
 * Fitur `layanan-diproses`: pegawai mengajukan permintaan salinan SK, petugas satker
 * menekan Proses (tanpa catatan), tiket tetap terbuka dan dapat dibalas, pegawai tidak
 * dapat lagi membatalkan, lalu petugas menolaknya dari DIPROSES.
 */
import { expect, test, type Page } from "@playwright/test";
import { Bukti, pulihkan } from "./bukti";

// Pemohon = Aulia (kepala@test.local), petugas = Nadya (pegawai@test.local), keduanya BPS Provinsi.
// Kepala satker tidak boleh menjawab tiket orang lain (`tertutupBagi`, spec §3), jadi bukan petugas.
const NADYA = "10000000-0000-0000-0000-000000000002";

// Penugasan petugas hanya prasyarat; `petugas-layanan` menuntut nol petugas pada instance yang sama.
test.afterEach(async () => {
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
});

test("layanan-diproses: proses, balas, tanpa batal, lalu tolak", async ({ browser }) => {
  const bukti = new Bukti("layanan-diproses");
  const judul = `Salinan SK verify ${Date.now()}`;

  // Prasyarat: Nadya petugas layanan satkernya. Penetapan lewat UI sudah dijourney di `petugas-layanan`.
  await bukti.db(
    "00-prasyarat-petugas",
    `INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai)
     SELECT gen_random_uuid(), unit_kerja_id, id, DATE '2026-01-01' FROM pegawai WHERE id = $1
     RETURNING satker_id, pegawai_id, tanggal_mulai::text`,
    [NADYA],
  );

  const pegawai = await (await browser.newContext({ storageState: "e2e/.auth/kepala.json" })).newPage();
  const petugas = await (await browser.newContext({ storageState: "e2e/.auth/pegawai.json" })).newPage();
  const dialog = (p: Page) => p.getByRole("alertdialog").or(p.getByRole("dialog"));

  // 1. Pegawai mengajukan permintaan salinan SK.
  await pegawai.goto("/layanan/baru");
  await pegawai.getByRole("radio", { name: /Permintaan Salinan SK/ }).check();
  await pegawai.getByLabel("Judul").fill(judul);
  await pegawai.getByLabel("Uraian").fill("SK kenaikan pangkat terakhir.");
  await pegawai.getByRole("button", { name: "Kirim" }).click();
  await expect(pegawai.getByRole("heading", { name: judul })).toBeVisible();
  await expect(pegawai.getByRole("button", { name: "Batalkan permintaan" })).toBeVisible();
  await bukti.layar(pegawai, "01-pegawai-terbuka");
  const [{ id }] = await bukti.db<{ id: string }>("01-tiket", "SELECT id, status::text FROM tiket WHERE judul = $1", [judul]);

  // 2. Petugas menekan Proses: dialog tanpa kolom catatan.
  await petugas.goto(`/layanan/${id}?dari=antrean`);
  for (const nama of ["Proses", "Kabulkan", "Tolak"]) {
    await expect(petugas.getByRole("button", { name: nama, exact: true })).toBeVisible();
  }
  await bukti.layar(petugas, "02-petugas-terbuka");
  await petugas.getByRole("button", { name: "Proses", exact: true }).click();
  await expect(dialog(petugas)).toBeVisible();
  await expect(dialog(petugas).getByRole("textbox")).toHaveCount(0);
  await bukti.layar(petugas, "03-dialog-proses", dialog(petugas));
  await dialog(petugas).getByRole("button", { name: "Proses", exact: true }).click();
  await expect(petugas.getByText("Diproses", { exact: true }).first()).toBeVisible();
  await expect(petugas.getByRole("button", { name: "Proses", exact: true })).toHaveCount(0);
  await expect(petugas.getByRole("button", { name: "Kabulkan", exact: true })).toBeVisible();
  await expect(petugas.getByRole("button", { name: "Tolak", exact: true })).toBeVisible();
  await bukti.layar(petugas, "04-petugas-diproses");
  const [diproses] = await bukti.db<{ status: string; ditutup_pada: string | null }>(
    "04-diproses",
    `SELECT t.status::text, t.ditutup_pada::text,
       (SELECT json_agg(json_build_object('jenis', e.jenis, 'lama', e.status_lama, 'baru', e.status_baru) ORDER BY e.urutan)
          FROM tiket_entri e WHERE e.tiket_id = t.id) AS utas
     FROM tiket t WHERE t.id = $1`,
    [id],
  );
  expect(diproses).toMatchObject({ status: "DIPROSES", ditutup_pada: null });

  // 3. Pegawai: tidak dapat membatalkan, masih dapat membalas, tiket di tab Terbuka.
  await pegawai.reload();
  await expect(pegawai.getByText("Diproses", { exact: true }).first()).toBeVisible();
  // Redesain layanan: label tunggu "Diproses petugas" disembunyikan karena mengulang badge.
  await expect(pegawai.getByText("menandai tiket diproses")).toBeVisible();
  await expect(pegawai.getByText("Diproses petugas")).toHaveCount(0);
  await expect(pegawai.getByRole("button", { name: "Batalkan permintaan" })).toHaveCount(0);
  await pegawai.getByLabel("Balasan").fill("Terima kasih, saya tunggu.");
  await pegawai.getByRole("button", { name: "Kirim balasan" }).click();
  await expect(pegawai.getByText("Terima kasih, saya tunggu.")).toBeVisible();
  await bukti.layar(pegawai, "05-pegawai-diproses-dibalas");
  await pegawai.goto("/layanan");
  // Tautan baris bernama "Buka tiket #kode"; baris tabel memuat judul dan status.
  await expect(pegawai.getByRole("row", { name: new RegExp(judul) })).toContainText("Diproses");
  await bukti.layar(pegawai, "06-pegawai-tab-terbuka");

  // 4. Petugas: tiket di antrean Terbuka, lalu ditolak dari DIPROSES.
  await petugas.goto("/layanan/antrean");
  await expect(petugas.getByRole("row", { name: new RegExp(judul) })).toContainText("Diproses");
  await bukti.layar(petugas, "07-antrean-terbuka");
  await petugas.goto(`/layanan/${id}?dari=antrean`);
  await petugas.getByRole("button", { name: "Tolak", exact: true }).click();
  await dialog(petugas).getByRole("textbox").fill("Salinan SK tersebut tidak ditemukan di arsip.");
  await dialog(petugas).getByRole("button", { name: "Tolak", exact: true }).click();
  await expect(petugas.getByText("Ditolak", { exact: true }).first()).toBeVisible();
  await bukti.layar(petugas, "08-petugas-ditolak");
  const [akhir] = await bukti.db<{ status: string; ditutup_pada: string | null }>(
    "08-ditolak",
    `SELECT t.status::text, t.ditutup_pada::text,
       (SELECT json_agg(json_build_object('jenis', e.jenis, 'lama', e.status_lama, 'baru', e.status_baru) ORDER BY e.urutan)
          FROM tiket_entri e WHERE e.tiket_id = t.id) AS utas
     FROM tiket t WHERE t.id = $1`,
    [id],
  );
  expect(akhir.status).toBe("DITOLAK");
  expect(akhir.ditutup_pada).not.toBeNull();
});
