# Jabatan Kepala Bagian Umum

ADMIN/SUPER_ADMIN membuka profil satker provinsi di `/unit-kerja/:id` dan
menunjuk jabatan katalog yang berperan sebagai Kepala Bagian Umum. Pemangku
jabatan itu dikenali sebagai Kabag Umum pada pembacaan tiket layanan. Hanya
satker provinsi yang menampilkan panel; penunjukan tercatat di audit log.

## Sub-features

- `kabag-tunjuk` tombol "Atur Jabatan Kabag Umum", pilih jabatan, Simpan.
- `kabag-kosongkan` memilih "Belum ditentukan" mengosongkan; belum dijourney.
- `kabag-kabupaten` satker kabupaten/kota tidak menampilkan panel dan API menolak; hanya di test route.

## How to get to it (user POV)

- ADMIN/SUPER_ADMIN: `Unit Kerja`, pilih BPS Provinsi, `Buka profil unit kerja`, bagian Kepemimpinan.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/admin.json`; satker kode BPS `6500` dari seed demo; `jabatan_kabag_umum_id` kosong.

- **Tunjuk.** `page.goto("/unit-kerja/<id satker 6500>")`, klik `getByRole("button",
  { name: "Atur Jabatan Kabag Umum" })`, `getByRole("combobox", { name: "Jabatan" })` lalu `getByRole("option", { name })`, klik `Simpan`.
- **Efek samping.** Join `unit_kerja` dan `jabatan` untuk nama jabatan; baris `audit_log` untuk unit itu.
- **Bukti.** `-g jabatan-kabag-umum` menulis `01-sebelum.db.json` sampai `05-sesudah.png`.

## Gotchas

- Katalog seed tidak memuat nama "Kepala Bagian Umum"; journey memakai "Statistisi Ahli Muda" hanya untuk membuktikan alur penunjukan, bukan data nyata.
- Panel berada di dalam `FormSheet`; "— Belum ditentukan —" juga ada di opsi select, jadi lencana dicocokkan dengan `getByText("Belum ditentukan", { exact: true })`. Pilihan jabatan memakai Radix `combobox` + `option`, bukan `<select>`.
