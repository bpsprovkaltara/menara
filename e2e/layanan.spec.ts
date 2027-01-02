/**
 * Alur Layanan Kepegawaian lewat UI: permintaan salinan SK, surat tugas (pemohon, impor
 * mitra, naskah petugas), penetapan petugas, dan jabatan Kabag Umum.
 *
 * Semua tes di sini memakai baris yang sama (petugas Nadya dan satker provinsi), jadi
 * sengaja satu berkas: Playwright menjalankannya berurutan di satu worker.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test as dasar, type BrowserContext, type Page } from "@playwright/test";
import PizZip from "pizzip";
import { KOLOM_EKSPOR, PRIBADI_SINTETIS, barisMitra, bukuKerja } from "../tests/helpers/mitra-workbook";
import { PEGAWAI_UJI } from "./data-riwayat-tim";
import { berkasStatus, kueri, pilihTanggal } from "./langkah";

// Pemohon = Aulia (kepala@), petugas = Nadya (pegawai@), keduanya BPS Provinsi. Kepala satker
// tidak boleh menjawab tiket orang lain (spec layanan §3), jadi tidak bisa menjadi petugas.
const PEMOHON = "kepala@test.local";
const PETUGAS = "pegawai@test.local";
const ADMIN = "admin@test.local";
const NADYA = PEGAWAI_UJI.statistisiMuda;
const PROVINSI = "BPS Provinsi Kalimantan Utara";

/** Ada di judul setiap tiket berkas ini, supaya pemulihan hanya menyentuh tiketnya sendiri. */
const TANDA = "Uji E2E Layanan";
const PEGAWAI_BARU = { id: randomUUID(), nama: "Petugas Sintetis E2E" };

const PDF = Buffer.from("%PDF-1.4\n%%EOF\n");
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const test = dasar.extend<{ buka: (email: string) => Promise<Page> }>({
  /** Halaman baru dengan sesi akun uji; setelah tes konteksnya ditutup, lalu data dipulihkan. */
  buka: async ({ browser }, pakai) => {
    const konteks: BrowserContext[] = [];
    await pakai(async (email) => {
      const baru = await browser.newContext({ storageState: berkasStatus(email) });
      konteks.push(baru);
      return baru.newPage();
    });
    await Promise.all(konteks.map((k) => k.close()));
    // Bukan di afterEach: halaman yang masih terbuka bisa menulis tiket_bacaan di tengah pemulihan.
    await pulihkan();
  },
});

let satker = "";

/** Kembali ke keadaan seed: tanpa tiket uji, tanpa petugas uji, isian satker provinsi kosong. */
async function pulihkan(): Promise<void> {
  const tiket = (await kueri<{ id: string }>("SELECT id FROM tiket WHERE judul LIKE $1", [`%${TANDA}%`])).map((t) => t.id);
  for (const tabel of ["pesan_wa_tiket", "tiket_bacaan", "tiket_lampiran", "tiket_entri", "surat_tugas"]) {
    await kueri(`DELETE FROM ${tabel} WHERE tiket_id = ANY($1::text[])`, [tiket]);
  }
  await kueri("DELETE FROM audit_log WHERE entity = 'tiket' AND entity_id = ANY($1::text[])", [tiket]);
  await kueri("DELETE FROM tiket WHERE id = ANY($1::text[])", [tiket]);
  const petugas = [NADYA, PEGAWAI_BARU.id];
  await kueri("DELETE FROM audit_log WHERE entity = 'petugas_layanan' AND entity_id IN (SELECT id FROM petugas_layanan WHERE pegawai_id = ANY($1::text[]))", [petugas]);
  await kueri("DELETE FROM petugas_layanan WHERE pegawai_id = ANY($1::text[])", [petugas]);
  await kueri("DELETE FROM pegawai WHERE id = $1", [PEGAWAI_BARU.id]);
  await kueri("DELETE FROM audit_log WHERE entity = 'unit_kerja' AND entity_id = $1", [satker]);
  await kueri("UPDATE unit_kerja SET jabatan_kabag_umum_id = NULL, kota_penetapan = NULL WHERE id = $1", [satker]);
}

test.beforeEach(async () => {
  [{ satker }] = await kueri<{ satker: string }>("SELECT unit_kerja_id AS satker FROM pegawai WHERE id = $1", [NADYA]);
  await pulihkan();
  // Id pegawai demo bukan UUID RFC dan ditolak form penetapan, jadi petugas ditanam lewat SQL;
  // form penetapannya diuji terpisah di bawah dengan pegawai ber-UUID v4.
  await kueri(
    "INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai) VALUES (gen_random_uuid(), $1, $2, DATE '2026-01-01')",
    [satker, NADYA],
  );
});

const konfirmasi = (page: Page) => page.getByRole("alertdialog").or(page.getByRole("dialog"));

async function proses(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Proses", exact: true }).click();
  await konfirmasi(page).getByRole("button", { name: "Proses", exact: true }).click();
  await expect(page.getByText("Diproses", { exact: true }).first()).toBeVisible();
}

const utas = (id: string) =>
  kueri("SELECT jenis::text, isi, status_lama::text AS lama, status_baru::text AS baru FROM tiket_entri WHERE tiket_id = $1 ORDER BY urutan", [id]);

const statusTiket = (id: string) =>
  kueri("SELECT status::text, ditutup_pada IS NOT NULL AS ditutup FROM tiket WHERE id = $1", [id]);

const penerima = (id: string) =>
  kueri("SELECT jenis::text, nama, jabatan, nomor_induk FROM surat_tugas_penerima WHERE tiket_id = $1 ORDER BY urutan", [id]);

async function idTiket(judul: string): Promise<string> {
  const baris = await kueri<{ id: string }>("SELECT id FROM tiket WHERE judul = $1", [judul]);
  expect(baris).toHaveLength(1);
  return baris[0].id;
}

async function isiKegiatan(page: Page, kegiatan: string): Promise<void> {
  await page.goto("/layanan/baru");
  await page.getByRole("radio", { name: /Permintaan surat tugas/ }).check();
  await page.getByRole("textbox", { name: /^Kegiatan/ }).fill(kegiatan);
  await page.getByRole("textbox", { name: /^Lokasi/ }).fill("Tarakan");
  await pilihTanggal(page, "Tanggal mulai", 10);
  await pilihTanggal(page, "Tanggal selesai", 12);
}

test("permintaan salinan SK: proses, balas, tidak bisa dibatalkan, lalu ditolak", async ({ buka }) => {
  const judul = `${TANDA}: salinan SK`;
  const pemohon = await buka(PEMOHON);
  const petugas = await buka(PETUGAS);

  await pemohon.goto("/layanan/baru");
  await pemohon.getByRole("radio", { name: /Permintaan Salinan SK/ }).check();
  await pemohon.getByLabel("Judul").fill(judul);
  await pemohon.getByLabel("Uraian").fill("SK kenaikan pangkat terakhir.");
  await pemohon.getByRole("button", { name: "Kirim" }).click();
  await expect(pemohon.getByRole("heading", { name: judul })).toBeVisible();
  await expect(pemohon.getByRole("button", { name: "Batalkan permintaan" })).toBeVisible();
  const id = await idTiket(judul);

  await petugas.goto(`/layanan/${id}?dari=antrean`);
  await petugas.getByRole("button", { name: "Proses", exact: true }).click();
  await expect(konfirmasi(petugas)).toBeVisible();
  // Memproses tidak meminta catatan.
  await expect(konfirmasi(petugas).getByRole("textbox")).toHaveCount(0);
  await konfirmasi(petugas).getByRole("button", { name: "Proses", exact: true }).click();
  await expect(petugas.getByText("Diproses", { exact: true }).first()).toBeVisible();
  await expect(petugas.getByRole("button", { name: "Proses", exact: true })).toHaveCount(0);
  await expect(petugas.getByRole("button", { name: "Kabulkan", exact: true })).toBeVisible();
  expect(await statusTiket(id)).toEqual([{ status: "DIPROSES", ditutup: false }]);

  await pemohon.reload();
  await expect(pemohon.getByText("menandai tiket diproses")).toBeVisible();
  await expect(pemohon.getByRole("button", { name: "Batalkan permintaan" })).toHaveCount(0);
  await pemohon.getByLabel("Balasan").fill("Terima kasih, saya tunggu.");
  await pemohon.getByRole("button", { name: "Kirim balasan" }).click();
  await expect(pemohon.getByRole("main").getByText("Terima kasih, saya tunggu.")).toBeVisible();
  await pemohon.goto("/layanan");
  await expect(pemohon.getByRole("row", { name: new RegExp(judul) })).toContainText("Diproses");

  await petugas.goto("/layanan/antrean");
  await expect(petugas.getByRole("row", { name: new RegExp(judul) })).toContainText("Diproses");
  await petugas.goto(`/layanan/${id}?dari=antrean`);
  await petugas.getByRole("button", { name: "Tolak", exact: true }).click();
  await konfirmasi(petugas).getByRole("textbox").fill("Tidak ditemukan di arsip.");
  await konfirmasi(petugas).getByRole("button", { name: "Tolak", exact: true }).click();
  await expect(petugas.getByText("Ditolak", { exact: true }).first()).toBeVisible();
  expect(await statusTiket(id)).toEqual([{ status: "DITOLAK", ditutup: true }]);
  expect(await utas(id)).toEqual([
    { jenis: "PESAN", isi: "SK kenaikan pangkat terakhir.", lama: null, baru: null },
    { jenis: "PERUBAHAN_STATUS", isi: null, lama: "TERBUKA", baru: "DIPROSES" },
    { jenis: "PESAN", isi: "Terima kasih, saya tunggu.", lama: null, baru: null },
    { jenis: "PERUBAHAN_STATUS", isi: "Tidak ditemukan di arsip.", lama: "DIPROSES", baru: "DITOLAK" },
  ]);
});

test("surat tugas, pemohon: ajukan, sunting, lalu terkunci setelah diproses", async ({ buka }) => {
  test.setTimeout(90_000);
  const kegiatan = `Pelatihan ${TANDA}`;
  const judul = `Surat tugas: ${kegiatan}`;
  const pemohon = await buka(PEMOHON);
  const pilihPegawai = async (nama: string) => {
    await pemohon.getByPlaceholder("Cari nama atau satuan kerja…").fill(nama);
    await pemohon.getByRole("option", { name: new RegExp(nama) }).click();
  };

  await isiKegiatan(pemohon, kegiatan);
  await expect(pemohon.getByRole("textbox", { name: /^Judul/ })).toHaveCount(0);
  await expect(pemohon.getByRole("textbox", { name: /^Untuk/ })).toHaveValue(
    new RegExp(`^Sebagai peserta ${kegiatan} yang diselenggarakan di Tarakan tanggal 10–12 `),
  );
  await pilihPegawai("Rizki"); // satker lain (Malinau)
  await pilihPegawai("Nadya");
  await pemohon.getByLabel("Nama mitra").fill("Mitra Sintetis");
  await pemohon.getByRole("textbox", { name: /^Posisi/ }).fill("Pencacah");
  await pemohon.getByLabel("SOBAT ID (opsional)").fill("730100001");
  await pemohon.getByRole("button", { name: "Tambah mitra" }).click();
  await pemohon.getByRole("button", { name: "Naikkan Mitra Sintetis" }).click();

  // Rujukan yang terisi sebagian ditolak.
  await pemohon.getByLabel("Pengirim rujukan").fill("Instansi Sintetis");
  await pemohon.getByRole("button", { name: "Kirim" }).click();
  await expect(pemohon.getByText(/Rujukan diisi lengkap/)).toBeVisible();
  await pemohon.getByLabel("Nomor rujukan").fill("B-001/UJI");
  await pilihTanggal(pemohon, "Tanggal rujukan", 3);
  await pemohon.getByLabel(/^Lampiran/).setInputFiles({ name: "undangan.pdf", mimeType: "application/pdf", buffer: PDF });
  await pemohon.getByRole("button", { name: "Kirim" }).click();

  await expect(pemohon.getByRole("heading", { name: judul })).toBeVisible();
  const isi = pemohon.getByRole("main");
  await expect(isi.getByText("SOBAT ID 730100001")).toBeVisible();
  await expect(isi.getByText("undangan.pdf", { exact: true })).toBeVisible();
  // NIP pegawai lain hanya untuk petugas.
  await expect(isi.getByText(/NIP \d/)).toHaveCount(0);
  const id = await idTiket(judul);
  expect((await penerima(id)).map((p) => p.jenis)).toEqual(["PEGAWAI", "MITRA", "PEGAWAI"]);
  expect(await kueri("SELECT nama_tampil, mime_type FROM tiket_lampiran WHERE tiket_id = $1", [id])).toEqual([
    { nama_tampil: "undangan.pdf", mime_type: "application/pdf" },
  ]);

  await pemohon.getByRole("link", { name: "Ubah data" }).click();
  await expect(pemohon.getByRole("textbox", { name: /^Kegiatan/ })).toHaveValue(kegiatan);
  await pemohon.getByRole("textbox", { name: /^Lokasi/ }).fill("Nunukan");
  await expect(pemohon.getByRole("textbox", { name: /^Untuk/ })).toHaveValue(/di Nunukan tanggal/);
  await pemohon.getByRole("button", { name: "Hapus Mitra Sintetis" }).click();
  await pemohon.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(pemohon.getByText("Data surat tugas diperbarui")).toBeVisible();
  await expect(isi.getByText("Nunukan", { exact: true })).toBeVisible();
  expect((await penerima(id)).map((p) => p.jenis)).toEqual(["PEGAWAI", "PEGAWAI"]);
  expect(await kueri("SELECT lokasi, rujukan_nomor FROM surat_tugas WHERE tiket_id = $1", [id])).toEqual([
    { lokasi: "Nunukan", rujukan_nomor: "B-001/UJI" },
  ]);

  const petugas = await buka(PETUGAS);
  await petugas.goto(`/layanan/${id}?dari=antrean`);
  await expect(petugas.getByRole("main").getByText(/NIP \d/).first()).toBeVisible();
  await expect(petugas.getByRole("link", { name: "Ubah data" })).toHaveCount(0);
  // Surat tugas hanya dikabulkan lewat unggah naskah final.
  await expect(petugas.getByRole("button", { name: "Kabulkan", exact: true })).toHaveCount(0);
  await proses(petugas);

  await pemohon.reload();
  await expect(pemohon.getByText("Diproses", { exact: true }).first()).toBeVisible();
  await expect(pemohon.getByRole("link", { name: "Ubah data" })).toHaveCount(0);
  await pemohon.goto(`/layanan/${id}/ubah`);
  await expect(pemohon).toHaveURL((url) => url.pathname === `/layanan/${id}`);
  expect(await statusTiket(id)).toEqual([{ status: "DIPROSES", ditutup: false }]);
});

test("surat tugas, impor mitra: tolak berkas salah, centang, kirim, lalu tambah saat menyunting", async ({ buka }) => {
  test.setTimeout(90_000);
  const kegiatan = `Impor mitra ${TANDA}`;
  const berkas = (isi: Buffer) => ({ name: "mitra.xlsx", mimeType: XLSX, buffer: isi });
  const ekspor = bukuKerja([
    ["Ekspor mitra sintetis"],
    [...KOLOM_EKSPOR],
    barisMitra("Mitra Alfa", "Petugas Pendataan", "910000001", "Diterima", 1),
    [],
    barisMitra("Mitra Beta", "Petugas Pemeriksaan", "910000002", "Diterima", 2),
    barisMitra("Mitra Gamma", "Petugas Pendataan", "910000003", "Penawaran Kerja Dibatalkan", 3),
    barisMitra("Mitra Alfa Ganda", "Petugas Pendataan", "910000001", "Diterima", 4),
    barisMitra("Mitra Delta", "Petugas Pengolahan", "910000004", "Diterima", 5),
  ]);
  const page = await buka(PEMOHON);
  const unggah = page.getByLabel(/^Berkas Excel/);
  const daftar = page.getByRole("group", { name: "Mitra diterima" });
  const penugasan = page.getByRole("group", { name: "Yang ditugaskan" });

  await isiKegiatan(page, kegiatan);
  await unggah.setInputFiles(berkas(bukuKerja([["Nama", "Jabatan"], ["Mitra Alfa", "Petugas"]])));
  await expect(page.getByRole("alert").filter({ hasText: "Nama Lengkap, Posisi, SOBAT ID, dan Status Seleksi" })).toBeVisible();
  await unggah.setInputFiles({ name: "mitra.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2\n") });
  await expect(page.getByRole("alert").filter({ hasText: ".xls atau .xlsx" })).toBeVisible();

  // Satu ganda dan satu dibatalkan dilewati; tidak ada yang tercentang otomatis.
  await unggah.setInputFiles(berkas(ekspor));
  await expect(daftar.getByText("3 mitra diterima, 2 baris dilewati.")).toBeVisible();
  await expect(daftar.getByRole("checkbox")).toHaveCount(3);
  await expect(daftar.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(daftar.getByRole("button", { name: "Tambah yang dipilih (0)" })).toBeDisabled();
  for (const nilai of PRIBADI_SINTETIS) await expect(page.getByRole("main")).not.toContainText(nilai);

  await daftar.getByRole("checkbox", { name: /Mitra Alfa/ }).check();
  await daftar.getByRole("checkbox", { name: /Mitra Delta/ }).check();
  await daftar.getByRole("button", { name: "Tambah yang dipilih (2)" }).click();
  await expect(penugasan.getByText("1. Mitra Alfa · Mitra, Petugas Pendataan · SOBAT ID 910000001")).toBeVisible();
  await expect(penugasan.getByText("2. Mitra Delta · Mitra, Petugas Pengolahan · SOBAT ID 910000004")).toBeVisible();
  await expect(daftar.getByText("2 sudah ada di daftar")).toBeVisible();
  await expect(daftar.getByRole("checkbox")).toHaveCount(1);

  await page.getByRole("button", { name: "Kirim" }).click();
  await expect(page.getByRole("heading", { name: `Surat tugas: ${kegiatan}` })).toBeVisible();
  const id = await idTiket(`Surat tugas: ${kegiatan}`);
  const alfaDelta = [
    { jenis: "MITRA", nama: "Mitra Alfa", jabatan: "Petugas Pendataan", nomor_induk: "910000001" },
    { jenis: "MITRA", nama: "Mitra Delta", jabatan: "Petugas Pengolahan", nomor_induk: "910000004" },
  ];
  expect(await penerima(id)).toEqual(alfaDelta);
  // Kolom pribadi dari ekspor tidak tersimpan di data maupun percakapan tiket.
  const [{ teks }] = await kueri<{ teks: string }>(
    `SELECT concat((SELECT json_agg(s) FROM surat_tugas s WHERE s.tiket_id = $1), (SELECT json_agg(p) FROM surat_tugas_penerima p WHERE p.tiket_id = $1),
       (SELECT json_agg(e) FROM tiket_entri e WHERE e.tiket_id = $1)) AS teks`,
    [id],
  );
  expect(teks).toContain("Mitra Alfa");
  for (const nilai of PRIBADI_SINTETIS) expect(teks).not.toContain(nilai);

  await page.getByRole("link", { name: "Ubah data" }).click();
  await unggah.setInputFiles(berkas(ekspor));
  // Yang sudah ditugaskan tidak ditawarkan lagi.
  await expect(daftar.getByRole("checkbox")).toHaveCount(1);
  await daftar.getByRole("button", { name: "Pilih semua" }).click();
  await daftar.getByRole("button", { name: "Tambah yang dipilih (1)" }).click();
  await expect(penugasan.getByText(/^3\. Mitra Beta/)).toBeVisible();
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page.getByText("Data surat tugas diperbarui")).toBeVisible();
  expect(await penerima(id)).toEqual([
    ...alfaDelta,
    { jenis: "MITRA", nama: "Mitra Beta", jabatan: "Petugas Pemeriksaan", nomor_induk: "910000002" },
  ]);
});

test("surat tugas, petugas: kunci naskah, unduh DOCX, buka kunci, unggah final; pemohon mengunduh PDF", async ({ buka }) => {
  test.setTimeout(120_000);
  const kegiatan = `Rapat <Uji> & Koordinasi ${TANDA}`;
  const page = await buka(PETUGAS);
  const pemohon = await buka(PEMOHON);
  const admin = await buka(ADMIN);
  const tahap = (p: Page) => p.getByRole("navigation", { name: "Tahap permintaan surat tugas" });
  const kunci = page.getByRole("button", { name: "Siapkan untuk tanda tangan" });

  // Form pemohon sudah diuji di atas; di sini tiket diajukan lewat endpoint yang sama.
  const buat = await pemohon.request.post("/api/v1/layanan/tiket", {
    multipart: {
      laci: "PERMINTAAN",
      jenisPermintaan: "SURAT_TUGAS",
      kirimKeProvinsi: "false",
      suratTugas: JSON.stringify({
        kegiatan,
        lokasi: "Tarakan",
        tanggalMulai: "2026-12-10",
        tanggalSelesai: "2026-12-12",
        untuk: "Sebagai peserta rapat uji",
        penerima: [
          { jenis: "PEGAWAI", pegawaiId: PEGAWAI_UJI.pranataKomputer },
          { jenis: "MITRA", nama: "Mitra Uji", posisi: "Pencacah", sobatId: "730100001" },
        ],
      }),
    },
  });
  expect(buat.status()).toBe(201);
  const { id } = (await buat.json()).data as { id: string };

  await page.goto(`/layanan/${id}?dari=antrean`);
  await expect(tahap(page).getByText("Diajukan (tahap saat ini)")).toBeVisible();
  await expect(kunci).toHaveCount(0);
  await proses(page);
  await expect(tahap(page).getByText("Diproses (tahap saat ini)")).toBeVisible();

  // Kunci ditolak sampai nomor, tanggal surat, dan kota penetapan terisi.
  await kunci.click();
  await expect(page.getByText("Nomor surat wajib diisi sebelum dikunci.")).toBeVisible();
  await page.getByRole("link", { name: "Sunting naskah" }).click();
  await page.getByRole("textbox", { name: /^Nomor surat/ }).fill("B-123/UJI/2026");
  await pilihTanggal(page, "Tanggal surat", 15);
  await page.getByRole("button", { name: "Simpan perubahan" }).click();
  await expect(page).toHaveURL((url) => url.pathname === `/layanan/${id}`);
  await expect(page.getByText("B-123/UJI/2026").first()).toBeVisible();
  await kunci.click();
  await expect(page.getByText(/Kota penetapan satker belum diisi/)).toBeVisible();

  await admin.goto(`/unit-kerja/${satker}`);
  await admin.getByRole("button", { name: "Wilayah & Jabatan Kepala" }).click();
  const lembar = admin.getByRole("dialog");
  await lembar.getByLabel("Kota penetapan").fill("Tanjung Selor");
  await lembar.getByRole("button", { name: "Simpan" }).click();
  await expect(lembar).toHaveCount(0);
  await expect(admin.getByText("Tanjung Selor", { exact: true })).toBeVisible();
  expect(await kueri("SELECT kota_penetapan FROM unit_kerja WHERE id = $1", [satker])).toEqual([{ kota_penetapan: "Tanjung Selor" }]);

  const naskah = () =>
    kueri("SELECT nomor, siap_ttd_pada IS NOT NULL AS terkunci, penandatangan_nama IS NOT NULL AS bernama FROM surat_tugas WHERE tiket_id = $1", [id]);
  await kunci.click();
  await expect(tahap(page).getByText("Siap ditandatangani (tahap saat ini)")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sunting naskah" })).toHaveCount(0);
  expect(await naskah()).toEqual([{ nomor: "B-123/UJI/2026", terkunci: true, bernama: true }]);

  const [docx] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Unduh DOCX" }).click()]);
  expect(docx.suggestedFilename()).toBe(`surat-tugas-${id.slice(0, 8)}.docx`);
  const xml = new PizZip(readFileSync(await docx.path())).file("word/document.xml")!.asText();
  for (const teks of ["B-123/UJI/2026", "Tanjung Selor, 15 ", "Mitra Uji", "SOBAT ID. 730100001 / Mitra Statistik", "NIP. ", "Kepala Badan Pusat Statistik"]) {
    expect(xml).toContain(teks);
  }
  // Pemohon tidak dapat mengunduh naskah yang belum ditandatangani.
  expect((await pemohon.request.get(`/api/v1/layanan/tiket/${id}/surat-tugas/docx`)).status()).toBe(404);

  await page.getByRole("button", { name: "Buka kunci" }).click();
  await expect(page.getByText("Naskah dibuka kembali untuk perbaikan")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sunting naskah" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unggah naskah final" })).toHaveCount(0);
  expect(await naskah()).toEqual([{ nomor: "B-123/UJI/2026", terkunci: false, bernama: false }]);
  await kunci.click();
  await expect(tahap(page).getByText("Siap ditandatangani (tahap saat ini)")).toBeVisible();

  const pilih = page.getByLabel(/Naskah yang sudah ditandatangani/);
  await pilih.setInputFiles({ name: "final.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
  await expect(page.getByText("Naskah final harus berkas PDF.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Unggah naskah final" })).toBeDisabled();
  await pilih.setInputFiles({ name: "final.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByRole("button", { name: "Unggah naskah final" }).click();
  await konfirmasi(page).getByRole("button", { name: "Unggah dan tutup" }).click();
  await expect(tahap(page).getByText("Selesai (selesai)")).toBeVisible();
  await expect(page.getByText("Naskah surat tugas", { exact: true })).toHaveCount(0);
  expect(await statusTiket(id)).toEqual([{ status: "DIKABULKAN", ditutup: true }]);
  expect((await utas(id)).slice(-2)).toEqual([
    { jenis: "PESAN", isi: "Naskah final yang sudah ditandatangani terlampir.", lama: null, baru: null },
    { jenis: "PERUBAHAN_STATUS", isi: null, lama: "DIPROSES", baru: "DIKABULKAN" },
  ]);

  await pemohon.goto(`/layanan/${id}`);
  await expect(tahap(pemohon).getByText("Selesai (selesai)")).toBeVisible();
  const [pdf] = await Promise.all([pemohon.waitForEvent("download"), pemohon.getByRole("link", { name: "Unduh final.pdf" }).click()]);
  expect(readFileSync(await pdf.path()).equals(PDF)).toBe(true);
});

test("admin menetapkan petugas layanan lalu mengakhirinya", async ({ buka }) => {
  await kueri(
    `INSERT INTO pegawai (id, unit_kerja_id, nip, nama_lengkap, email, jabatan, jenis_jabatan, golongan, tanggal_masuk, updated_at)
     VALUES ($1, $2, '333333333333333333', $3, $4, 'Statistisi Ahli Pertama', 'FUNGSIONAL', 'III/a', '2020-01-01', NOW())`,
    [PEGAWAI_BARU.id, satker, PEGAWAI_BARU.nama, `petugas-${PEGAWAI_BARU.id}@test.local`],
  );
  // Tanggal 1 dan 2 bulan lalu: pasti sudah lewat, jadi status akhirnya selalu "Berakhir".
  const kini = new Date();
  const bulanLalu = new Date(kini.getFullYear(), kini.getMonth() - 1, 1);
  const awalan = `${bulanLalu.getFullYear()}-${String(bulanLalu.getMonth() + 1).padStart(2, "0")}`;
  const penetapan = () =>
    kueri("SELECT id, satker_id, tanggal_mulai::text AS mulai, tanggal_selesai::text AS selesai FROM petugas_layanan WHERE pegawai_id = $1", [PEGAWAI_BARU.id]);
  const page = await buka(ADMIN);

  await page.goto("/layanan/petugas");
  await page.getByRole("button", { name: "Tetapkan petugas" }).click();
  const form = page.getByRole("dialog", { name: "Tetapkan petugas layanan" });
  await form.getByRole("combobox", { name: "Satker", exact: true }).click();
  await page.getByRole("option", { name: PROVINSI }).click();
  await form.getByRole("combobox", { name: "Pegawai", exact: true }).click();
  await page.getByRole("option", { name: PEGAWAI_BARU.nama }).click();
  await pilihTanggal(page, "Tanggal mulai", 1, true);
  await form.getByRole("button", { name: "Tetapkan", exact: true }).click();
  await expect(form).toBeHidden();
  const baris = page.getByRole("row", { name: new RegExp(PEGAWAI_BARU.nama) });
  await expect(baris.getByRole("cell", { name: "Berlaku", exact: true })).toBeVisible();
  expect(await penetapan()).toEqual([{ id: expect.any(String), satker_id: satker, mulai: `${awalan}-01`, selesai: null }]);

  await baris.getByRole("button", { name: /^Akhiri penetapan/ }).click();
  const akhiri = page.getByRole("dialog", { name: "Akhiri penetapan" });
  await pilihTanggal(page, "Tanggal selesai", 2, true);
  await akhiri.getByRole("button", { name: "Simpan" }).click();
  await expect(akhiri).toBeHidden();
  await expect(baris.getByRole("cell", { name: "Berakhir", exact: true })).toBeVisible();
  const [akhir] = await penetapan();
  expect(akhir).toMatchObject({ mulai: `${awalan}-01`, selesai: `${awalan}-02` });
  expect(await kueri("SELECT action::text FROM audit_log WHERE entity = 'petugas_layanan' AND entity_id = $1 ORDER BY occurred_at", [akhir.id])).toEqual([
    { action: "CREATE" },
    { action: "UPDATE" },
  ]);
});

test("admin menunjuk jabatan Kabag Umum satker provinsi", async ({ buka }) => {
  const jabatan = "Statistisi Ahli Muda";
  const page = await buka(ADMIN);
  const belum = page.getByRole("main").getByText("Belum ditentukan", { exact: true });

  await page.goto(`/unit-kerja/${satker}`);
  await expect(belum).toBeVisible();
  await page.getByRole("button", { name: "Atur Jabatan Kabag Umum" }).click();
  const lembar = page.getByRole("dialog");
  await lembar.getByRole("combobox", { name: "Jabatan" }).click();
  await page.getByRole("option", { name: jabatan, exact: true }).click();
  await lembar.getByRole("button", { name: "Simpan" }).click();
  await expect(lembar).toHaveCount(0);
  await expect(belum).toHaveCount(0);

  const [tersimpan] = await kueri(
    "SELECT j.id, j.nama FROM unit_kerja u JOIN jabatan j ON j.id = u.jabatan_kabag_umum_id WHERE u.id = $1",
    [satker],
  );
  expect(tersimpan).toMatchObject({ nama: jabatan });
  expect(await kueri("SELECT action::text, after FROM audit_log WHERE entity = 'unit_kerja' AND entity_id = $1", [satker])).toEqual([
    { action: "UPDATE", after: { jabatanKabagUmumId: tersimpan.id } },
  ]);
});
