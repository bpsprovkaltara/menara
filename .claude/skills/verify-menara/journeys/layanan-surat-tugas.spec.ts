/**
 * Fitur `layanan-surat-tugas`: petugas layanan memproses permintaan surat tugas, menyunting
 * naskah, mengunci ("Siap ditandatangani"), mengunduh DOCX, membuka kunci, lalu mengunggah
 * naskah final yang menutup tiket; pemohon melihat penelusur tahap dan mengunduh PDF-nya.
 * Pemohon tidak dapat mengunduh DOCX. Tiket diajukan lewat endpoint yang dipakai form pemohon.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, request, test, type Page } from "@playwright/test";
import PizZip from "pizzip";
import { Bukti, pulihkan } from "./bukti";

test.use({ storageState: "e2e/.auth/pegawai.json" });

const NADYA = "10000000-0000-0000-0000-000000000002";

async function pilihTanggal(page: Page, grup: string, hari: number) {
  await page.getByRole("group", { name: grup }).getByRole("button").first().click();
  const kalender = page.getByRole("dialog");
  await kalender.locator("table button").filter({ hasText: new RegExp(`^${hari}$`) }).first().click();
  await page.keyboard.press("Escape");
  await kalender.waitFor({ state: "detached" });
}

test("layanan-surat-tugas: sunting, kunci, unduh DOCX, buka kunci, unggah naskah final", async ({ page, baseURL, browser }) => {
  test.setTimeout(120_000);
  const bukti = new Bukti("layanan-surat-tugas");
  const kegiatan = `Rapat <Uji> & Koordinasi ${Date.now()}`;
  const [{ satker }] = await bukti.db<{ satker: string }>("00-satker", "SELECT unit_kerja_id AS satker FROM pegawai WHERE id = $1", [NADYA]);
  const [{ kabag }] = await bukti.db<{ kabag: string | null }>("00-kabag", "SELECT jabatan_kabag_umum_id AS kabag FROM unit_kerja WHERE id = $1", [satker]);
  // Prasyarat fixture (dipulihkan di akhir): Nadya petugas layanan satkernya, kota penetapan masih kosong.
  await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = NULL, kota_penetapan = NULL WHERE id = $1", [satker]);
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
  await pulihkan(
    "INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai) VALUES (gen_random_uuid(), $1, $2, DATE '2026-01-01')",
    [satker, NADYA],
  );
  try {
    // Pemohon (kepala) mengajukan lewat endpoint form, dengan satu pegawai dan satu mitra.
    const pemohon = await request.newContext({ baseURL, storageState: "e2e/.auth/kepala.json" });
    const [{ id: pegawaiId }] = await bukti.db<{ id: string }>("01-pegawai", "SELECT id FROM pegawai WHERE nama_lengkap ILIKE 'Rizki%' LIMIT 1");
    const buat = await pemohon.post("/api/v1/layanan/tiket", {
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
            { jenis: "PEGAWAI", pegawaiId },
            { jenis: "MITRA", nama: "Mitra Uji", posisi: "Pencacah", sobatId: "730100001" },
          ],
        }),
      },
    });
    expect(buat.status()).toBe(201);
    const { id: tiketId } = (await buat.json()).data as { id: string };

    // Petugas memproses tiket.
    await page.goto(`/layanan/${tiketId}?dari=antrean`);
    await expect(page.getByRole("heading", { name: `Surat tugas: ${kegiatan}` })).toBeVisible();
    await expect(page.getByText("Naskah surat tugas", { exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Proses", exact: true }).click();
    await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Proses", exact: true }).click();
    await expect(page.getByText("Naskah surat tugas", { exact: true })).toBeVisible();
    await bukti.layar(page, "02-diproses-panel-naskah");

    // Kunci ditolak sampai nomor, tanggal, dan kota penetapan ada.
    await page.getByRole("button", { name: "Siapkan untuk tanda tangan" }).click();
    await expect(page.getByText("Nomor surat wajib diisi sebelum dikunci.")).toBeVisible();

    // Petugas menyunting naskah.
    await page.getByRole("link", { name: "Sunting naskah" }).click();
    await page.waitForURL(/\/ubah$/);
    await page.getByRole("textbox", { name: /^Nomor surat/ }).fill("B-123/UJI/2026");
    await pilihTanggal(page, "Tanggal surat", 15);
    await bukti.layar(page, "03-form-sunting-petugas");
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
    await page.waitForURL(new RegExp(`/layanan/${tiketId}$`));
    await expect(page.getByText("B-123/UJI/2026")).toBeVisible();

    // Kota penetapan kosong menahan kunci; setelah diisi admin kunci berhasil.
    await page.getByRole("button", { name: "Siapkan untuk tanda tangan" }).click();
    await expect(page.getByText(/Kota penetapan satker belum diisi/)).toBeVisible();
    await bukti.layar(page, "04-kunci-ditolak-kota-kosong");
    await pulihkan("UPDATE unit_kerja SET kota_penetapan = 'Tanjung Selor' WHERE id = $1", [satker]);
    await page.getByRole("button", { name: "Siapkan untuk tanda tangan" }).click();
    await expect(page.getByText("Siap ditandatangani", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Buka kunci" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sunting naskah" })).toBeHidden();
    await bukti.layar(page, "05-terkunci");
    await bukti.db("05-db-terkunci", "SELECT nomor, tanggal_surat::text, penandatangan_nama, siap_ttd_pada IS NOT NULL AS terkunci FROM surat_tugas WHERE tiket_id = $1", [tiketId]);
    await bukti.db("05-db-utas", "SELECT isi FROM tiket_entri WHERE tiket_id = $1 ORDER BY urutan", [tiketId]);
    await bukti.db("05-db-audit", "SELECT action, before, after FROM audit_log WHERE entity = 'tiket' AND entity_id = $1", [tiketId]);

    // Unduh DOCX dari tombol; isi diperiksa.
    const [unduhan] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Unduh DOCX" }).click()]);
    expect(unduhan.suggestedFilename()).toBe(`surat-tugas-${tiketId.slice(0, 8)}.docx`);
    const berkas = path.join(bukti.dir, "06-surat-tugas.docx");
    await unduhan.saveAs(berkas);
    const xml = new PizZip(readFileSync(berkas)).file("word/document.xml")!.asText();
    expect(xml).toContain("B-123/UJI/2026");
    expect(xml).toContain("Tanjung Selor, 15 ");
    expect(xml).toContain("Mitra Uji");
    expect(xml).toContain("SOBAT ID. 730100001 / Mitra Statistik");
    expect(xml).toContain("NIP. ");
    expect(xml).toContain("Kepala Badan Pusat Statistik");

    // Pemohon tidak melihat panel dan mendapat 404 seragam untuk DOCX.
    const docxPemohon = await pemohon.get(`/api/v1/layanan/tiket/${tiketId}/surat-tugas/docx`);
    expect(docxPemohon.status()).toBe(404);
    expect((await docxPemohon.json()).error).toBe("Tiket tidak ditemukan");
    const sunting = await pemohon.patch(`/api/v1/layanan/tiket/${tiketId}/surat-tugas/petugas`, { data: {} });
    expect([400, 403]).toContain(sunting.status());

    // Buka kunci mengembalikan ke sunting.
    await page.getByRole("button", { name: "Buka kunci" }).click();
    await expect(page.getByRole("button", { name: "Siapkan untuk tanda tangan" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sunting naskah" })).toBeVisible();
    await expect(page.getByText("Naskah dibuka kembali untuk perbaikan")).toBeVisible();
    await bukti.layar(page, "07-kunci-dibuka");

    // Penelusur tahap mengikuti status dan kunci: Diproses sebelum kunci, Siap ditandatangani sesudahnya.
    const tahap = (p: Page) => p.getByRole("navigation", { name: "Tahap permintaan surat tugas" });
    await expect(tahap(page).getByText("Diproses (tahap saat ini)")).toBeVisible();
    await expect(page.getByRole("button", { name: "Unggah naskah final" })).toBeHidden();
    await page.getByRole("button", { name: "Siapkan untuk tanda tangan" }).click();
    await expect(tahap(page).getByText("Siap ditandatangani (tahap saat ini)")).toBeVisible();
    await bukti.layar(page, "08-tahap-siap-ttd");

    // Layar sempit: hanya label tahap saat ini yang tampak, tanpa meluap; sisanya tetap terbaca pembaca layar.
    await page.setViewportSize({ width: 375, height: 812 });
    const lebar = async (nama: string) => (await tahap(page).getByText(nama).first().boundingBox())?.width ?? 0;
    expect(await lebar("Siap ditandatangani")).toBeGreaterThan(40);
    expect(await lebar("Diajukan")).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await bukti.layar(page, "08b-tahap-sempit");
    await page.setViewportSize({ width: 1280, height: 720 });

    // Jalur status generik tidak dapat mengabulkan surat tugas, terkunci atau tidak.
    const generik = await page.request.post(`/api/v1/layanan/tiket/${tiketId}/status`, { data: { ke: "DIKABULKAN", catatan: "x" } });
    expect(generik.status()).toBe(400);

    // Naskah final: bukan PDF ditolak di pemilih; PDF diunggah lewat dialog konfirmasi dan menutup tiket.
    const pilih = page.getByLabel(/Naskah yang sudah ditandatangani/);
    await pilih.setInputFiles({ name: "final.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
    await expect(page.getByText("Naskah final harus berkas PDF.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Unggah naskah final" })).toBeDisabled();
    await pilih.setInputFiles({ name: "final.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
    await page.getByRole("button", { name: "Unggah naskah final" }).click();
    await bukti.layar(page, "09-konfirmasi-unggah");
    await page.getByRole("dialog").getByRole("button", { name: "Unggah dan tutup" }).click();
    await expect(page.getByText("Naskah final yang sudah ditandatangani terlampir.")).toBeVisible();
    await expect(tahap(page).getByText("Selesai (selesai)")).toBeVisible();
    await expect(page.getByText("Naskah surat tugas", { exact: true })).toBeHidden();
    await bukti.layar(page, "10-selesai-petugas");
    await bukti.db("10-db-tiket", "SELECT status, ditutup_pada IS NOT NULL AS ditutup FROM tiket WHERE id = $1", [tiketId]);
    await bukti.db("10-db-lampiran", "SELECT mime_type, ukuran FROM tiket_lampiran WHERE tiket_id = $1", [tiketId]);
    await bukti.db("10-db-utas", "SELECT jenis, isi, status_lama, status_baru FROM tiket_entri WHERE tiket_id = $1 ORDER BY urutan", [tiketId]);

    // Pemohon melihat tahap Selesai dan mengunduh PDF lewat route lampiran.
    const konteks = await browser.newContext({ baseURL, storageState: "e2e/.auth/kepala.json" });
    try {
      const halaman = await konteks.newPage();
      await halaman.goto(`/layanan/${tiketId}`);
      await expect(tahap(halaman).getByText("Selesai (selesai)")).toBeVisible();
      await expect(halaman.getByText("Naskah final yang sudah ditandatangani terlampir.")).toBeVisible();
      await bukti.layar(halaman, "11-selesai-pemohon");
      const [pdf] = await Promise.all([halaman.waitForEvent("download"), halaman.getByRole("link", { name: "Unduh final.pdf" }).click()]);
      const salinan = path.join(bukti.dir, "12-naskah-final.pdf");
      await pdf.saveAs(salinan);
      expect(readFileSync(salinan).subarray(0, 5).toString()).toBe("%PDF-");
    } finally {
      await konteks.close();
    }
  } finally {
    await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
    await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = $2, kota_penetapan = NULL WHERE id = $1", [satker, kabag]);
  }
});
