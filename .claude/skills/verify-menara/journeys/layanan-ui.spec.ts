/**
 * Fitur `layanan-ui`: tangkapan layar alur tiket layanan untuk review visual.
 * Pemilik (pegawai@) mengajukan tiga tiket; petugas (pegawai2@) membalas dari
 * antrean dan menolak satu permintaan. Shell menggulir di dalam `<main>`, jadi
 * tiap layar diambil dua kali: setinggi fold (1440×900) dan setinggi isi.
 */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Bukti } from "./bukti";

const PEMILIK = "e2e/.auth/pegawai.json";
const PETUGAS = "e2e/.auth/pegawai2.json";

async function sebagai(browser: Browser, storageState: string, lebar = 1440, tinggi = 900): Promise<Page> {
  const ctx = await browser.newContext({ storageState, viewport: { width: lebar, height: tinggi } });
  return ctx.newPage();
}

/** Fold plus versi setinggi isi `<main>` (screenshot halaman penuh terpotong oleh shell). */
async function layar(bukti: Bukti, page: Page, langkah: string): Promise<void> {
  // Bukan networkidle: lonceng notifikasi terus mem-polling.
  await page.locator("main h1").first().waitFor();
  await page.waitForTimeout(400); // fadeUp DetailHero selesai
  const awal = page.viewportSize()!;
  await bukti.layar(page, `${langkah}-fold`);
  const isi = await page.locator("main").evaluate((m) => m.scrollHeight - m.clientHeight);
  if (isi > 0) {
    await page.setViewportSize({ width: awal.width, height: awal.height + isi + 16 });
    await bukti.layar(page, `${langkah}-penuh`);
    await page.setViewportSize(awal);
  }
}

async function ajukan(page: Page, jenis: RegExp, judul: string, uraian: string): Promise<void> {
  await page.goto("/layanan/baru");
  await page.getByRole("radio", { name: jenis }).check();
  await page.getByLabel("Judul").fill(judul);
  await page.getByLabel("Uraian").fill(uraian);
  await page.getByRole("button", { name: "Kirim" }).click();
  await page.waitForURL(/\/layanan\/[0-9a-f-]{36}$/);
}

test("layanan-ui: daftar, antrean, form baru, detail", async ({ browser }) => {
  test.setTimeout(420_000);
  const bukti = new Bukti("layanan-ui");

  // Prasyarat: petugas berlaku harus pegawai satker itu sendiri. Pindahkan pegawai demo
  // Rizki (akun pegawai2@) ke satker pemilik, lalu tetapkan sebagai petugas.
  await bukti.db(
    "00-prasyarat-petugas",
    `WITH s AS (SELECT unit_kerja_id FROM pegawai WHERE id = '10000000-0000-0000-0000-000000000002'),
     p AS (UPDATE pegawai SET unit_kerja_id = (SELECT unit_kerja_id FROM s)
           WHERE id = '10000000-0000-0000-0000-000000000003' RETURNING id)
     INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai)
     SELECT gen_random_uuid(), s.unit_kerja_id, p.id, DATE '2026-01-01' FROM s, p RETURNING satker_id`,
  );

  const pemilik = await sebagai(browser, PEMILIK);
  await pemilik.goto("/layanan");
  await expect(pemilik.getByRole("heading", { name: "Layanan Kepegawaian", level: 1 })).toBeVisible();
  await layar(bukti, pemilik, "01-daftar-kosong");

  await pemilik.goto("/layanan/baru");
  await layar(bukti, pemilik, "02-baru-konsultasi");
  await pemilik.getByRole("radio", { name: /Permintaan perubahan data/ }).check();
  await layar(bukti, pemilik, "03-baru-perubahan-data");

  await ajukan(
    pemilik,
    /Permintaan perubahan data/,
    "Presensi 3 November tercatat alpa",
    "Saya hadir rapat koordinasi di kantor provinsi pada 3 November, tetapi presensi tercatat alpa. Mohon diperbaiki.",
  );
  await ajukan(pemilik, /Permintaan salinan SK/, "Salinan SK kenaikan pangkat 2024", "Mohon salinan SK kenaikan pangkat terakhir saya.");
  await ajukan(
    pemilik,
    /^Konsultasi/,
    "Syarat pengajuan tugas belajar S2",
    "Selamat pagi. Saya ingin mengajukan tugas belajar S2 tahun depan. Dokumen apa saja yang perlu disiapkan, dan kapan batas pengajuannya?",
  );
  const urlKonsultasi = pemilik.url();
  await layar(bukti, pemilik, "04-detail-pemilik-baru");

  await pemilik.goto("/layanan");
  await layar(bukti, pemilik, "05-daftar-terbuka");

  const petugas = await sebagai(browser, PETUGAS);
  await petugas.goto("/layanan/antrean");
  await layar(bukti, petugas, "06-antrean");

  await petugas.goto(urlKonsultasi);
  await layar(bukti, petugas, "07-detail-petugas");
  // Area unggah tersembunyi sampai diminta; fokus pindah ke pemilih berkas.
  await petugas.getByRole("button", { name: "Lampirkan berkas" }).click();
  await expect(petugas.locator('input[type="file"]')).toBeFocused();
  await petugas.getByRole("button", { name: "Buka permintaan perubahan data" }).click();
  await layar(bukti, petugas, "07b-lampiran-dan-buka-permintaan");
  await petugas.getByRole("button", { name: "Batal" }).click();
  await petugas.getByLabel("Balasan").fill(
    "Selamat pagi. Dokumen yang perlu disiapkan: surat usulan atasan, LoA atau bukti pendaftaran, dan rencana studi. Batas pengajuan akhir Februari.",
  );
  await petugas.getByRole("button", { name: "Kirim balasan" }).click();
  await expect(petugas.getByText("Balasan terkirim.")).toBeVisible();

  await pemilik.goto(urlKonsultasi);
  await pemilik.getByLabel("Balasan").fill("Terima kasih. Apakah LoA bersyarat (conditional) bisa dipakai?");
  await pemilik.getByRole("button", { name: "Kirim balasan" }).click();
  await expect(pemilik.getByText("Balasan terkirim.")).toBeVisible();
  await pemilik.reload();
  await layar(bukti, pemilik, "08-detail-utas");

  await petugas.goto("/layanan/antrean");
  // Tolak permintaan presensi supaya ada tiket ditutup dengan catatan status.
  const baris = petugas.getByRole("row", { name: /Presensi 3 November/ });
  await baris.getByRole("link").click();
  await petugas.getByRole("button", { name: "Tolak" }).click();
  await petugas.getByLabel("Alasan penolakan").fill("Tanggal 3 November tercatat dinas luar; perbaikan lewat SPT, bukan presensi.");
  await layar(bukti, petugas, "09-konfirmasi-tolak");
  await petugas.getByRole("dialog").getByRole("button", { name: "Tolak" }).click();
  await expect(petugas.getByText(/menandai tiket ditolak/)).toBeVisible();
  await layar(bukti, petugas, "10-detail-ditutup");

  await pemilik.goto("/layanan?kelompok=ditutup");
  await layar(bukti, pemilik, "11-daftar-ditutup");

  const hp = await sebagai(browser, PEMILIK, 390, 844);
  await hp.goto("/layanan");
  await layar(bukti, hp, "12-hp-daftar");
  await hp.goto(urlKonsultasi);
  await layar(bukti, hp, "13-hp-detail");
});
