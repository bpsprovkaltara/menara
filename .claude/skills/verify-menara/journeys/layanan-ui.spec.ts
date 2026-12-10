/**
 * Fitur `layanan-ui`: tangkapan layar alur tiket layanan untuk review visual.
 * Pemilik (pegawai@) mengajukan tiga tiket; petugas (pegawai2@) membalas dari
 * antrean dan menolak satu permintaan. Shell menggulir di dalam `<main>`, jadi
 * tiap layar diambil dua kali: setinggi fold (1440×900) dan setinggi isi.
 */
import { expect, test, type Browser, type Page } from "@playwright/test";
import { Bukti, pulihkan } from "./bukti";
import { buatDocx } from "../../../../tests/helpers/zip";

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

const RIZKI = "10000000-0000-0000-0000-000000000003";
let unitAsalRizki: string | null = null;
// Fixture memindahkan Rizki dan menjadikannya petugas; pulihkan agar journey berikutnya tidak terpengaruh.
test.afterEach(async () => {
  if (unitAsalRizki) await pulihkan("UPDATE pegawai SET unit_kerja_id = $1 WHERE id = $2", [unitAsalRizki, RIZKI]);
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [RIZKI]);
});
test("layanan-ui: daftar, antrean, form baru, detail", async ({ browser }) => {
  test.setTimeout(900_000);
  const bukti = new Bukti("layanan-ui");

  // Prasyarat: petugas berlaku harus pegawai satker itu sendiri. Pindahkan pegawai demo
  // Rizki (akun pegawai2@) ke satker pemilik, lalu tetapkan sebagai petugas.
  // Journey lain (layanan-diproses) menjadikan pemilik (Nadya) petugas satkernya pada instance yang
  // sama; petugas yang mengajukan tiket otomatis mengirimnya ke provinsi, jadi akhiri penugasan itu dulu.
  await bukti.db(
    "00-prasyarat-akhiri-petugas-pemilik",
    `UPDATE petugas_layanan SET tanggal_selesai = CURRENT_DATE - 1
     WHERE pegawai_id = '10000000-0000-0000-0000-000000000002' AND tanggal_selesai IS NULL RETURNING id`,
  );
  [{ unit: unitAsalRizki }] = await bukti.db<{ unit: string | null }>(
    "00-unit-asal-rizki",
    "SELECT unit_kerja_id AS unit FROM pegawai WHERE id = $1",
    [RIZKI],
  );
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
  await pemilik.getByRole("radio", { name: /^Perubahan data/ }).check();
  await layar(bukti, pemilik, "03-baru-perubahan-data");

  await ajukan(
    pemilik,
    /^Perubahan data/,
    "Presensi 3 November tercatat alpa",
    "Saya hadir rapat koordinasi di kantor provinsi pada 3 November, tetapi presensi tercatat alpa. Mohon diperbaiki.",
  );
  await ajukan(pemilik, /Permintaan Salinan SK/, "Salinan SK kenaikan pangkat 2024", "Mohon salinan SK kenaikan pangkat terakhir saya.");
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

  // --- Permintaan SK, lampiran (seret, tambah, hapus), DOCX, lihat dan unduh ---
  const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  const DOCX = Buffer.from(buatDocx());
  await pemilik.goto("/layanan/baru");
  await pemilik.getByRole("radio", { name: /^Permintaan SK/ }).check();
  await layar(bukti, pemilik, "14-baru-permintaan-sk");
  await pemilik.getByLabel("Judul").fill("Permintaan SK pengangkatan jabatan fungsional");
  await pemilik.getByLabel("Uraian").fill("Mohon diterbitkan SK pengangkatan pertama ke jabatan fungsional sesuai usulan terlampir.");
  // Simulasikan seret-dan-lepas dua berkas ke area unggah (satu tipe terlarang ikut terseret).
  await pemilik.locator("label[for]").filter({ hasText: "seret ke sini" }).evaluate((el, pdf) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(pdf)], "dasar-usulan.pdf", { type: "application/pdf" }));
    dt.items.add(new File([new Uint8Array(pdf)], "salah.exe", { type: "application/x-msdownload" }));
    el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, [...PDF]);
  const daftar = pemilik.getByRole("list", { name: "Berkas terpilih" });
  await expect(daftar.getByText("dasar-usulan.pdf")).toBeVisible();
  await expect(pemilik.getByText(/1 berkas dilewati/)).toBeVisible();
  // Pilihan kedua menambah, tidak menimpa.
  await pemilik.locator('input[type="file"]').setInputFiles({
    name: "usulan.docx",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: DOCX,
  });
  await expect(daftar.getByRole("listitem")).toHaveCount(2);
  await layar(bukti, pemilik, "15-baru-lampiran-daftar");
  await pemilik.getByRole("button", { name: "Hapus dasar-usulan.pdf" }).click();
  await expect(daftar.getByRole("listitem")).toHaveCount(1);
  await pemilik.locator('input[type="file"]').setInputFiles({ name: "dasar-usulan.pdf", mimeType: "application/pdf", buffer: PDF });
  await expect(daftar.getByRole("listitem")).toHaveCount(2);
  await pemilik.getByRole("button", { name: "Kirim" }).click();
  await pemilik.waitForURL(/\/layanan\/[0-9a-f-]{36}$/);
  const urlSk = pemilik.url();
  await expect(pemilik.getByRole("link", { name: "Lihat dasar-usulan.pdf" })).toHaveAttribute("target", "_blank");
  await expect(pemilik.getByRole("link", { name: "Lihat dasar-usulan.pdf" })).toHaveAttribute("rel", /noopener/);
  await expect(pemilik.getByRole("link", { name: "Lihat usulan.docx" })).toHaveCount(0); // DOCX tidak punya Lihat
  await layar(bukti, pemilik, "16-detail-sk-lampiran");
  // Header: PDF boleh inline, DOCX selalu attachment, pihak luar 404.
  const hrefPdf = (await pemilik.getByRole("link", { name: "Unduh dasar-usulan.pdf" }).getAttribute("href"))!;
  const hrefDocx = (await pemilik.getByRole("link", { name: "Unduh usulan.docx" }).getAttribute("href"))!;
  const inlinePdf = await pemilik.request.get(`${hrefPdf}?disposisi=inline`);
  const dlDocx = await pemilik.request.get(`${hrefDocx}?disposisi=inline`);
  const ctxLuar = await browser.newContext({ storageState: "e2e/.auth/kepala.json" });
  const luar = await ctxLuar.request.get(`${hrefPdf}?disposisi=inline`);
  bukti.tulis("17-header-lampiran.json", {
    pdfInline: { status: inlinePdf.status(), disposition: inlinePdf.headers()["content-disposition"]?.split(";")[0], nosniff: inlinePdf.headers()["x-content-type-options"] },
    docxMeskiPinta: { status: dlDocx.status(), disposition: dlDocx.headers()["content-disposition"]?.split(";")[0], type: dlDocx.headers()["content-type"] },
    pihakLuar: luar.status(),
  });
  expect(inlinePdf.headers()["content-disposition"]).toMatch(/^inline;/);
  expect(dlDocx.headers()["content-disposition"]).toMatch(/^attachment;/);
  expect(luar.status()).toBe(404);
  const [unduh] = await Promise.all([
    pemilik.waitForEvent("download"),
    pemilik.getByRole("link", { name: "Unduh usulan.docx" }).click(),
  ]);
  expect(unduh.suggestedFilename()).toBe("usulan.docx");
  // Petugas: Kabulkan tanpa lampiran petugas ditolak; setelah melampirkan SK baru, lolos.
  await petugas.goto(urlSk);
  await petugas.getByRole("button", { name: "Kabulkan" }).click();
  await petugas.getByRole("dialog").getByRole("button", { name: "Kabulkan" }).click();
  await expect(petugas.getByRole("alert")).toContainText("Lampirkan berkas SK lebih dulu");
  await layar(bukti, petugas, "18-kabulkan-tanpa-lampiran");
  await petugas.goto(urlSk);
  await petugas.getByRole("button", { name: "Lampirkan berkas" }).click();
  await petugas.locator('input[type="file"]').setInputFiles({ name: "sk-terbit.pdf", mimeType: "application/pdf", buffer: PDF });
  await petugas.getByLabel("Balasan").fill("SK sudah terbit, terlampir.");
  await petugas.getByRole("button", { name: "Kirim balasan" }).click();
  await expect(petugas.getByText("Balasan terkirim.")).toBeVisible();
  await petugas.getByRole("button", { name: "Kabulkan" }).click();
  await petugas.getByRole("dialog").getByRole("button", { name: "Kabulkan" }).click();
  await expect(petugas.getByText(/menandai tiket dikabulkan/)).toBeVisible();
  await layar(bukti, petugas, "19-sk-dikabulkan");
  await ctxLuar.close();
});
