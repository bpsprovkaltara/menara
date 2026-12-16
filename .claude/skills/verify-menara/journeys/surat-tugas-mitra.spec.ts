/**
 * Fitur `surat-tugas-mitra`: pemohon mengunggah ekspor sistem mitra (sintetis) di form
 * surat tugas, mencentang mitra yang diterima, menambahkannya, lalu mengirim dan
 * menyunting. Hanya nama, posisi, dan SOBAT ID yang pernah sampai ke form atau DB.
 */
import { expect, test, type Page } from "@playwright/test";
import { Bukti, pulihkan } from "./bukti";
import { KOLOM_EKSPOR, PRIBADI_SINTETIS, barisMitra, bukuKerja } from "../../../../tests/helpers/mitra-workbook";

test.use({ storageState: "e2e/.auth/kepala.json" });
// Prasyarat seperti journey `surat-tugas`: Nadya petugas layanan, Kabag Umum dikosongkan lalu dipulihkan.
const NADYA = "10000000-0000-0000-0000-000000000002";

async function pilihTanggal(page: Page, grup: string, hari: number) {
  await page.getByRole("group", { name: grup }).getByRole("button").first().click();
  const kalender = page.getByRole("dialog");
  await kalender.locator("table button").filter({ hasText: new RegExp(`^${hari}$`) }).first().click();
  await page.keyboard.press("Escape");
  await expect(kalender).toHaveCount(0);
}

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const berkas = (nama: string, isi: Buffer) => ({ name: nama, mimeType: XLSX_MIME, buffer: isi });

const EKSPOR = bukuKerja([
  ["Ekspor mitra sintetis"],
  [...KOLOM_EKSPOR],
  barisMitra("Mitra Alfa", "Petugas Pendataan", "910000001", "Diterima", 1),
  [],
  barisMitra("Mitra Beta", "Petugas Pemeriksaan", "910000002", "Diterima", 2),
  barisMitra("Mitra Gamma", "Petugas Pendataan", "910000003", "Penawaran Kerja Dibatalkan", 3),
  barisMitra("Mitra Alfa Ganda", "Petugas Pendataan", "910000001", "Diterima", 4),
  barisMitra("Mitra Delta", "Petugas Pengolahan", "910000004", "Diterima", 5),
]);

test("surat-tugas-mitra: impor, centang, tambah, kirim, sunting", async ({ page }) => {
  test.setTimeout(180_000);
  const bukti = new Bukti("surat-tugas-mitra");
  const kegiatan = `Pelatihan mitra ${Date.now()}`;
  const [{ satker }] = await bukti.db<{ satker: string }>("00-satker", "SELECT unit_kerja_id AS satker FROM pegawai WHERE id = $1", [NADYA]);
  const [{ kabag }] = await bukti.db<{ kabag: string | null }>("00-kabag", "SELECT jabatan_kabag_umum_id AS kabag FROM unit_kerja WHERE id = $1", [satker]);
  await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = NULL WHERE id = $1", [satker]);
  await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
  await pulihkan(
    "INSERT INTO petugas_layanan (id, satker_id, pegawai_id, tanggal_mulai) VALUES (gen_random_uuid(), $1, $2, DATE '2026-01-01')",
    [satker, NADYA],
  );
  try {
    await page.goto("/layanan/baru");
    await page.getByRole("radio", { name: /Permintaan surat tugas/ }).check();
    await page.getByRole("textbox", { name: /^Kegiatan/ }).fill(kegiatan);
    await page.getByRole("textbox", { name: /^Lokasi/ }).fill("Tarakan");
    await pilihTanggal(page, "Tanggal mulai", 10);
    await pilihTanggal(page, "Tanggal selesai", 12);
    const unggah = page.getByLabel(/^Berkas Excel/);

    // Berkas tanpa judul kolom ditolak dengan pesan yang bisa ditindaklanjuti.
    await unggah.setInputFiles(berkas("salah.xlsx", bukuKerja([["Nama", "Jabatan"], ["Mitra Alfa", "Petugas"]])));
    await expect(page.getByRole("alert").filter({ hasText: "Nama Lengkap, Posisi, SOBAT ID, dan Status Seleksi" })).toBeVisible();
    await bukti.layar(page, "01-header-salah");

    // Ekstensi yang salah ditolak server, bukan diam-diam.
    await unggah.setInputFiles({ name: "mitra.csv", mimeType: "text/csv", buffer: Buffer.from("a,b\n1,2\n") });
    await expect(page.getByRole("alert").filter({ hasText: ".xls atau .xlsx" })).toBeVisible();

    // Berkas sah: tiga mitra diterima (satu ganda dan satu dibatalkan dilewati), tidak ada yang tercentang.
    await unggah.setInputFiles(berkas("mitra.xlsx", EKSPOR));
    const daftar = page.getByRole("group", { name: "Mitra diterima" });
    await expect(daftar.getByText("3 mitra diterima, 2 baris dilewati.")).toBeVisible();
    await expect(daftar.getByRole("checkbox")).toHaveCount(3);
    await expect(daftar.getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(daftar.getByRole("button", { name: "Tambah yang dipilih (0)" })).toBeDisabled();
    for (const nilai of PRIBADI_SINTETIS) await expect(page.locator("main")).not.toContainText(nilai);
    await bukti.layar(page, "02-pratinjau");

    // Centang dua dari tiga lalu tambahkan; yang ditambahkan hilang dari tawaran.
    await daftar.getByRole("checkbox", { name: /Mitra Alfa/ }).check();
    await daftar.getByRole("checkbox", { name: /Mitra Delta/ }).check();
    await daftar.getByRole("button", { name: "Tambah yang dipilih (2)" }).click();
    const penugasan = page.getByRole("group", { name: "Yang ditugaskan" });
    await expect(penugasan.getByText("1. Mitra Alfa · Mitra, Petugas Pendataan · SOBAT ID 910000001")).toBeVisible();
    await expect(penugasan.getByText("2. Mitra Delta · Mitra, Petugas Pengolahan · SOBAT ID 910000004")).toBeVisible();
    await expect(daftar.getByText("2 sudah ada di daftar")).toBeVisible();
    await expect(daftar.getByRole("checkbox")).toHaveCount(1);
    await bukti.layar(page, "03-setelah-tambah");

    // Unggah ulang berkas yang sama tidak menggandakan mitra yang sudah ada.
    await unggah.setInputFiles(berkas("mitra.xlsx", EKSPOR));
    await expect(daftar.getByRole("checkbox")).toHaveCount(1);

    await page.getByRole("button", { name: "Kirim" }).click();
    await expect(page.getByRole("heading", { name: `Surat tugas: ${kegiatan}` })).toBeVisible();
    await bukti.layar(page, "04-detail");
    const [{ id }] = await bukti.db<{ id: string }>("04-tiket", "SELECT id FROM tiket WHERE judul = $1", [`Surat tugas: ${kegiatan}`]);
    const penerima = () =>
      bukti.db("04-penerima", "SELECT jenis::text, nama, jabatan, nomor_induk FROM surat_tugas_penerima WHERE tiket_id = $1 ORDER BY urutan", [id]);
    expect(await penerima()).toEqual([
      { jenis: "MITRA", nama: "Mitra Alfa", jabatan: "Petugas Pendataan", nomor_induk: "910000001" },
      { jenis: "MITRA", nama: "Mitra Delta", jabatan: "Petugas Pengolahan", nomor_induk: "910000004" },
    ]);
    // Tidak ada kolom pribadi dari ekspor yang tersimpan di tabel mana pun milik tiket.
    const bocor = await bukti.db(
      "04-bocor",
      "SELECT count(*)::int AS n FROM surat_tugas_penerima p JOIN tiket_entri e ON e.tiket_id = p.tiket_id WHERE p.tiket_id = $1 AND (p::text LIKE '%Contoh%' OR e::text LIKE '%Contoh%')",
      [id],
    );
    expect(bocor).toEqual([{ n: 0 }]);

    // Sunting: tambah mitra ketiga dari berkas yang sama.
    await page.getByRole("link", { name: "Ubah data" }).click();
    await page.getByLabel(/^Berkas Excel/).setInputFiles(berkas("mitra.xlsx", EKSPOR));
    const daftarUbah = page.getByRole("group", { name: "Mitra diterima" });
    await expect(daftarUbah.getByRole("checkbox")).toHaveCount(1);
    await daftarUbah.getByRole("button", { name: "Pilih semua" }).click();
    await daftarUbah.getByRole("button", { name: "Tambah yang dipilih (1)" }).click();
    await expect(page.getByRole("group", { name: "Yang ditugaskan" }).getByText(/^3\. Mitra Beta/)).toBeVisible();
    await bukti.layar(page, "05-ubah-setelah-tambah");
    await page.getByRole("button", { name: "Simpan perubahan" }).click();
    await expect(page.getByText("Data surat tugas diperbarui")).toBeVisible();
    expect((await penerima()).map((p) => (p as { nama: string }).nama)).toEqual(["Mitra Alfa", "Mitra Delta", "Mitra Beta"]);
    await bukti.layar(page, "06-detail-sesudah-ubah");

    // Server memvalidasi ulang: baris yang tak pernah ada di pratinjau tetap tunduk pada aturan mitra.
    const nakal = await page.request.patch(`/api/v1/layanan/tiket/${id}/surat-tugas`, {
      data: {
        kegiatan, lokasi: "x", tanggalMulai: "2026-12-10", tanggalSelesai: "2026-12-10", untuk: "x",
        penerima: [{ jenis: "MITRA", nama: "Mitra X", posisi: "Y", sobatId: "bukan-angka" }],
      },
    });
    expect(nakal.status()).toBe(400);
    bukti.tulis("07-validasi-ulang.json", { status: nakal.status() });
  } finally {
    await pulihkan("DELETE FROM petugas_layanan WHERE pegawai_id = $1", [NADYA]);
    await pulihkan("UPDATE unit_kerja SET jabatan_kabag_umum_id = $2 WHERE id = $1", [satker, kabag]);
  }
});
