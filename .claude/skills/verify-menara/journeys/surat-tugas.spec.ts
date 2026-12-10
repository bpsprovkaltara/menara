/**
 * Fitur `surat-tugas`: admin mengisi kota penetapan, pemohon mengajukan permintaan
 * surat tugas (pegawai lintas satker + mitra, rujukan, lampiran), menyuntingnya
 * selagi Terbuka, petugas melihat semuanya lalu memproses, dan sesudah itu
 * pemohon tidak dapat menyunting lagi.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { Bukti, pulihkan } from "./bukti";

// Pemohon = Aulia (kepala@test.local), petugas = Nadya (pegawai@test.local), keduanya BPS Provinsi.
const NADYA = "10000000-0000-0000-0000-000000000002";

// Prasyarat dipulihkan: `petugas-layanan` menuntut nol petugas, dan jabatan Kabag Umum semula
// dikembalikan agar journey sesudahnya tidak berubah.
let kabagSemula: { satker: string; jabatan: string | null } | null = null;
test.afterEach(async () => {
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
  if (kabagSemula) {
    await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = $2 WHERE id = $1", [
      kabagSemula.satker,
      kabagSemula.jabatan,
    ]);
  }
});

/** DatePicker design system: buka grup bernama, pilih tanggal di bulan yang tampil. */
async function pilihTanggal(page: Page, grup: string, hari: number) {
  await page.getByRole("group", { name: grup }).getByRole("button").first().click();
  const kalender = page.getByRole("dialog");
  await kalender.locator("table button").filter({ hasText: new RegExp(`^${hari}$`) }).first().click();
  await page.keyboard.press("Escape");
  await expect(kalender).toHaveCount(0);
}

const cariPegawai = async (page: Page, nama: string) => {
  await page.getByPlaceholder("Cari nama atau satuan kerja…").fill(nama);
  await page.getByRole("option", { name: new RegExp(nama) }).click();
};

test("surat-tugas: kota penetapan, ajukan, sunting, proses, terkunci", async ({ browser }) => {
  test.setTimeout(180_000);
  const bukti = new Bukti("surat-tugas");
  const kegiatan = `Pelatihan verify ${Date.now()}`;
  const halaman = async (akun: string) =>
    (await browser.newContext({ storageState: `e2e/.auth/${akun}.json` })).newPage();

  // 1. Admin mengisi kota penetapan satker provinsi.
  const admin = await halaman("admin");
  const [{ id: satker }] = await bukti.db<{ id: string }>(
    "00-satker",
    "SELECT unit_kerja_id AS id FROM pegawai WHERE id = $1",
    [NADYA],
  );
  await admin.goto(`/unit-kerja/${satker}`);
  await admin.getByRole("button", { name: "Wilayah & Jabatan Kepala" }).click();
  const lembar = admin.getByRole("dialog");
  await lembar.getByLabel("Kota penetapan").fill("Tanjung Selor");
  await bukti.layar(admin, "01-form-kota", lembar);
  await lembar.getByRole("button", { name: "Simpan" }).click();
  await expect(lembar).toHaveCount(0);
  await expect(admin.getByText("Tanjung Selor")).toBeVisible();
  await bukti.layar(admin, "02-kota-tersimpan");
  expect(
    await bukti.db("02-kota", "SELECT kota_penetapan FROM unit_kerja WHERE id = $1", [satker]),
  ).toEqual([{ kota_penetapan: "Tanjung Selor" }]);

  // `jabatan-kabag-umum` menunjuk jabatan Nadya sebagai Kabag Umum dan tidak memulihkannya; Kabag
  // Umum tidak boleh menjawab tiket (spec layanan §3), jadi kosongkan selama journey ini.
  const [{ jabatan }] = await bukti.db<{ jabatan: string | null }>(
    "00-prasyarat-kabag",
    "SELECT jabatan_kabag_umum_id AS jabatan FROM unit_kerja WHERE id = $1",
    [satker],
  );
  kabagSemula = { satker, jabatan };
  await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = NULL WHERE id = $1", [satker]);
  // Hapus sisa journey lain (baris yang sudah berakhir juga menggagalkan INSERT) sebelum menetapkan.
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
  await bukti.db(
    "00-prasyarat-petugas",
    `INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai)
     SELECT gen_random_uuid(), unit_kerja_id, id, DATE '2026-01-01' FROM pegawai WHERE id = $1
     RETURNING satker_id, pegawai_id, tanggal_mulai::text`,
    [NADYA],
  );

  // 2. Pemohon mengisi form.
  const pemohon = await halaman("kepala");
  await pemohon.goto("/layanan/baru");
  await pemohon.getByRole("radio", { name: /Permintaan surat tugas/ }).check();
  await expect(pemohon.getByRole("textbox", { name: /^Judul/ })).toHaveCount(0);
  await pemohon.getByRole("textbox", { name: /^Kegiatan/ }).fill(kegiatan);
  await pemohon.getByRole("textbox", { name: /^Lokasi/ }).fill("Tarakan");
  await pilihTanggal(pemohon, "Tanggal mulai", 10);
  await pilihTanggal(pemohon, "Tanggal selesai", 12);
  await expect(pemohon.getByRole("textbox", { name: /^Untuk/ })).toHaveValue(
    new RegExp(`^Sebagai peserta ${kegiatan} yang diselenggarakan di Tarakan tanggal 10–12 `),
  );
  await cariPegawai(pemohon, "Rizki"); // satker lain (Malinau)
  await cariPegawai(pemohon, "Nadya");
  await pemohon.getByLabel("Nama mitra").fill("Mitra Sintetis");
  await pemohon.getByRole("textbox", { name: /^Posisi/ }).fill("Pencacah");
  await pemohon.getByLabel("SOBAT ID (opsional)").fill("730100001");
  await pemohon.getByRole("button", { name: "Tambah mitra" }).click();
  await pemohon.getByRole("button", { name: "Naikkan Mitra Sintetis" }).click();
  await pemohon.getByLabel("Pengirim rujukan").fill("Instansi Sintetis");
  await pemohon.getByRole("button", { name: "Kirim" }).click();
  await expect(pemohon.getByText(/Rujukan diisi lengkap/)).toBeVisible();
  await bukti.layar(pemohon, "03-galat-rujukan");
  await pemohon.getByLabel("Nomor rujukan").fill("B-001/UJI");
  await pilihTanggal(pemohon, "Tanggal rujukan", 3);
  await pemohon.locator('input[type="file"]').setInputFiles({
    name: "undangan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\nundangan sintetis\n%%EOF\n"),
  });
  await bukti.layar(pemohon, "04-form-terisi");
  await pemohon.setViewportSize({ width: 390, height: 844 });
  await bukti.layar(pemohon, "04b-form-ponsel");
  await pemohon.setViewportSize({ width: 1280, height: 720 });
  await pemohon.getByRole("button", { name: "Kirim" }).click();

  // 3. Detail: pemohon melihat datanya, tanpa NIP pegawai.
  await expect(pemohon.getByRole("heading", { name: `Surat tugas: ${kegiatan}` })).toBeVisible();
  const data: Locator = pemohon.locator("main");
  await expect(data.getByText("SOBAT ID 730100001")).toBeVisible();
  await expect(data.getByText(/NIP \d/)).toHaveCount(0);
  await expect(data.getByText("undangan.pdf", { exact: true })).toBeVisible();
  await bukti.layar(pemohon, "05-detail-pemohon");
  const [{ id }] = await bukti.db<{ id: string }>("05-tiket", "SELECT id FROM tiket WHERE judul = $1", [
    `Surat tugas: ${kegiatan}`,
  ]);
  const penerima = () =>
    bukti.db<{ jenis: string; nama: string }>(
      "penerima",
      "SELECT jenis::text, nama FROM surat_tugas_penerima WHERE tiket_id = $1 ORDER BY urutan",
      [id],
    );
  expect((await penerima()).map((p) => p.jenis)).toEqual(["PEGAWAI", "MITRA", "PEGAWAI"]);

  // 4. Sunting selagi Terbuka.
  await pemohon.getByRole("link", { name: "Ubah data" }).click();
  await expect(pemohon.getByRole("textbox", { name: /^Kegiatan/ })).toHaveValue(kegiatan);
  await pemohon.getByRole("textbox", { name: /^Lokasi/ }).fill("Nunukan");
  await expect(pemohon.getByRole("textbox", { name: /^Untuk/ })).toHaveValue(/di Nunukan tanggal/);
  await pemohon.getByRole("button", { name: "Hapus Mitra Sintetis" }).click();
  await bukti.layar(pemohon, "06-form-ubah");
  await pemohon.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(pemohon.getByText("Data surat tugas diperbarui")).toBeVisible();
  await expect(pemohon.locator("main").getByText("Nunukan", { exact: true })).toBeVisible();
  await bukti.layar(pemohon, "07-detail-sesudah-ubah");
  expect((await penerima()).map((p) => p.jenis)).toEqual(["PEGAWAI", "PEGAWAI"]);

  // 5. Petugas melihat semuanya, lalu memproses. Tidak ada "Kabulkan".
  const petugas = await halaman("pegawai");
  await petugas.goto(`/layanan/${id}?dari=antrean`);
  await expect(petugas.locator("main").getByText(/NIP \d/).first()).toBeVisible();
  await expect(petugas.getByRole("link", { name: "Ubah data" })).toHaveCount(0);
  await expect(petugas.getByRole("button", { name: "Kabulkan", exact: true })).toHaveCount(0);
  await bukti.layar(petugas, "08-detail-petugas");
  await petugas.getByRole("button", { name: "Proses", exact: true }).click();
  const dialog = petugas.getByRole("alertdialog").or(petugas.getByRole("dialog"));
  await dialog.getByRole("button", { name: "Proses", exact: true }).click();
  await expect(petugas.getByText("Diproses", { exact: true }).first()).toBeVisible();

  // 6. Pemohon tidak dapat menyunting lagi: tombol hilang, halaman dialihkan, API 409.
  await pemohon.reload();
  await expect(pemohon.getByText("Diproses", { exact: true }).first()).toBeVisible();
  await expect(pemohon.getByRole("link", { name: "Ubah data" })).toHaveCount(0);
  await bukti.layar(pemohon, "09-pemohon-terkunci");
  await pemohon.goto(`/layanan/${id}/ubah`);
  await expect(pemohon).toHaveURL(new RegExp(`/layanan/${id}$`));
  const patch = await pemohon.request.patch(`/api/v1/layanan/tiket/${id}/surat-tugas`, {
    data: {
      kegiatan: "Terlambat",
      lokasi: "x",
      tanggalMulai: "2026-12-10",
      tanggalSelesai: "2026-12-10",
      untuk: "x",
      penerima: [{ jenis: "MITRA", nama: "x", posisi: "y" }],
    },
  });
  expect(patch.status()).toBe(409);
  bukti.tulis("10-patch-terkunci.json", { status: patch.status(), body: await patch.json() });
});
