/**
 * Walkthrough `layanan-surat-tugas`: pemohon mengajukan, petugas memproses, menyunting naskah,
 * mengunci, mengunduh DOCX, dan membuka kunci. Dua rekaman (pemohon, petugas) yang digabung
 * `scripts/walkthrough.sh`. Fixture sama dengan journey verify dan dipulihkan di akhir.
 */
import path from "node:path";
import { expect, request, test } from "@playwright/test";
import { pulihkan, tanya } from "../journeys/bukti";
import { gerak, gulir, jeda, kapsyen, ketik, klik, rekam, tenang } from "./tuntun";

const NADYA = "10000000-0000-0000-0000-000000000002";
const FITUR = "layanan-surat-tugas";
const DIR = path.resolve(__dirname, "../../../../test-results/verify/.walkthrough", FITUR);

test(`${FITUR}: walkthrough`, async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const kegiatan = "Rapat Koordinasi Pengolahan Data";
  const [{ satker }] = await tanya<{ satker: string }>("SELECT unit_kerja_id AS satker FROM pegawai WHERE id = $1", [NADYA]);
  const [{ kabag }] = await tanya<{ kabag: string | null }>("SELECT jabatan_kabag_umum_id AS kabag FROM unit_kerja WHERE id = $1", [satker]);
  await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = NULL, kota_penetapan = NULL WHERE id = $1", [satker]);
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
  await pulihkan(
    "INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai) VALUES (gen_random_uuid(), $1, $2, DATE '2026-01-01')",
    [satker, NADYA],
  );
  try {
    // Pemohon mengajukan lewat endpoint yang dipakai formulirnya; layar yang direkam adalah hasilnya.
    const api = await request.newContext({ baseURL: baseURL!, storageState: "e2e/.auth/kepala.json" });
    const [{ id: pegawaiId }] = await tanya<{ id: string }>("SELECT id FROM pegawai WHERE nama_lengkap ILIKE 'Rizki%' LIMIT 1");
    const buat = await api.post("/api/v1/layanan/tiket", {
      multipart: {
        laci: "PERMINTAAN",
        jenisPermintaan: "SURAT_TUGAS",
        kirimKeProvinsi: "false",
        suratTugas: JSON.stringify({
          kegiatan,
          lokasi: "Tarakan",
          tanggalMulai: "2026-12-10",
          tanggalSelesai: "2026-12-12",
          untuk: "Sebagai peserta rapat koordinasi",
          penerima: [
            { jenis: "PEGAWAI", pegawaiId },
            { jenis: "MITRA", nama: "Mitra Contoh", posisi: "Pencacah", sobatId: "730100001" },
          ],
        }),
      },
    });
    expect(buat.status()).toBe(201);
    const { id: tiketId } = (await buat.json()).data as { id: string };

    // ---- Bagian 1: pemohon ----
    const pemohon = await rekam(browser, { baseURL: baseURL!, storageState: "e2e/.auth/kepala.json", dir: DIR, nama: "01-pemohon" });
    {
      const { page } = pemohon;
      await page.goto(`/layanan/${tiketId}`);
      await tenang(page, 800);
      await kapsyen(page, "Pemohon: permintaan surat tugas sudah diajukan, status Terbuka", 3200);
      await gerak(page, page.getByRole("heading", { name: `Surat tugas: ${kegiatan}` }));
      await kapsyen(page, "Pemohon dapat mengubah isiannya selama petugas belum memproses", 3200);
      await gulir(page, 400);
      await kapsyen(page, "Panel naskah tidak tampil untuk pemohon: nomor, tanggal, dan penandatangan urusan petugas", 4200);
      await kapsyen(page, "");
    }
    await pemohon.selesai();

    // ---- Bagian 2: petugas ----
    const petugas = await rekam(browser, { baseURL: baseURL!, storageState: "e2e/.auth/pegawai.json", dir: DIR, nama: "02-petugas" });
    {
      const { page } = petugas;
      await page.goto("/layanan/antrean");
      await tenang(page, 800);
      await kapsyen(page, "Petugas layanan melihat permintaan masuk di antrean", 3200);
      await klik(page, page.getByRole("link", { name: `Buka tiket #${tiketId.slice(0, 8)}` }), 800);
      await page.waitForURL(new RegExp(`/layanan/${tiketId}`));
      await tenang(page);

      await kapsyen(page, "Petugas menekan Proses untuk mulai menjawab", 2600);
      await klik(page, page.getByRole("button", { name: "Proses", exact: true }), 900);
      await klik(page, page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: "Proses", exact: true }), 600);
      await expect(page.getByText("Naskah surat tugas", { exact: true })).toBeVisible();
      await tenang(page);
      await kapsyen(page, "Panel Naskah muncul, hanya untuk petugas yang menjawab", 3200);

      await kapsyen(page, "Mengunci tanpa nomor surat ditolak", 1600);
      await klik(page, page.getByRole("button", { name: "Siapkan untuk tanda tangan" }), 600);
      await expect(page.getByText("Nomor surat wajib diisi sebelum dikunci.")).toBeVisible();
      await jeda(page, 2600);

      await kapsyen(page, "Petugas membuka Sunting naskah", 1800);
      await klik(page, page.getByRole("link", { name: "Sunting naskah" }), 600);
      await page.waitForURL(/\/ubah$/);
      await tenang(page);

      await kapsyen(page, "Nomor surat diketik tangan oleh petugas", 1600);
      await ketik(page, page.getByRole("textbox", { name: /^Nomor surat/ }), "B-123/UJI/2026");

      await kapsyen(page, "Tanggal surat dipilih dari kalender", 1600);
      await klik(page, page.getByRole("group", { name: "Tanggal surat" }).getByRole("button").first(), 800);
      const kalender = page.getByRole("dialog");
      await klik(page, kalender.locator("table button").filter({ hasText: /^15$/ }).first(), 800);
      await page.keyboard.press("Escape");
      await kalender.waitFor({ state: "detached" });
      await jeda(page, 600);

      await kapsyen(page, "Menimbang dan Mengingat sudah berisi draf, bisa disunting", 3000);
      await gerak(page, page.getByRole("textbox", { name: /^Menimbang/ }));
      await gulir(page, 500);
      await kapsyen(page, "Penandatangan bawaan kepala satker; bisa diganti pegawai lain sebagai Plh. atau Plt.", 4200);
      await gulir(page, 1000);
      await kapsyen(page, "");

      await klik(page, page.getByRole("button", { name: "Simpan perubahan" }), 600);
      await page.waitForURL(new RegExp(`/layanan/${tiketId}$`));
      await tenang(page);
      await kapsyen(page, "Tersimpan: nomor surat tampil di panel", 2800);

      await kapsyen(page, "Kunci kembali ditolak: kota penetapan satker belum diisi", 1600);
      await klik(page, page.getByRole("button", { name: "Siapkan untuk tanda tangan" }), 600);
      await expect(page.getByText(/Kota penetapan satker belum diisi/)).toBeVisible();
      await jeda(page, 3200);

      await kapsyen(page, "Admin mengisi kota penetapan di data unit kerja", 2600);
      await pulihkan("UPDATE unit_kerja SET kota_penetapan = 'Tanjung Selor' WHERE id = $1", [satker]);
      await kapsyen(page, "Petugas mengunci: data pegawai dan penandatangan dibekukan", 1800);
      await klik(page, page.getByRole("button", { name: "Siapkan untuk tanda tangan" }), 600);
      await expect(page.getByRole("button", { name: "Buka kunci" })).toBeVisible();
      await tenang(page);
      await kapsyen(page, "Terkunci: nomor surat tercatat di utas tiket", 3400);

      await kapsyen(page, "Unduh DOCX: dibuat saat diminta, tidak disimpan di server", 2200);
      const unduh = page.getByRole("link", { name: "Unduh DOCX" });
      await gerak(page, unduh);
      const [berkas] = await Promise.all([page.waitForEvent("download"), unduh.click()]);
      expect(berkas.suggestedFilename()).toBe(`surat-tugas-${tiketId.slice(0, 8)}.docx`);
      await jeda(page, 1500);
      await kapsyen(page, "Nama berkas tanpa nama orang; pihak lain, termasuk pemohon, mendapat 404", 4200);

      await kapsyen(page, "Buka kunci untuk memperbaiki naskah; tercatat di utas", 1800);
      await klik(page, page.getByRole("button", { name: "Buka kunci" }), 600);
      await expect(page.getByRole("link", { name: "Sunting naskah" })).toBeVisible();
      await tenang(page);
      await kapsyen(page, "Selesai: naskah bisa disunting lagi dan dikunci ulang", 3400);
      await kapsyen(page, "");
    }
    await petugas.selesai();
  } finally {
    await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
    await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = $2, kota_penetapan = NULL WHERE id = $1", [satker, kabag]);
  }
});
