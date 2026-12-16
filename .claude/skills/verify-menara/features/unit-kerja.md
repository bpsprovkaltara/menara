# Pohon unit kerja

ADMIN melihat struktur organisasi di `/unit-kerja` sebagai daftar bertingkat
(satker, pita jabatan, formasi, pegawai), memilih sebuah node untuk melihat
detailnya, lalu membuka profil unit kerja.

## Sub-features

- `unit-ringkasan` menampilkan jumlah satker, formasi terisi, dan pegawai.
- `unit-pohon` menampilkan satker beserta jumlah pegawai.
- `unit-detail-node` mengisi panel `Detail` saat node dipilih.
- `unit-profil` membuka `/unit-kerja/<id>`.
- `unit-cari` menyaring pohon dengan kotak cari dan membuka cabang yang cocok.
- `unit-atensi` menandai satker dengan kursi kosong, pegawai luar formasi, atau
  kepala tidak sesuai; tombol `Perlu perhatian` menyaring ke satker itu.
- `unit-bagan` mengganti daftar dengan bagan lewat tab `Bagan` di kartu yang sama.

## How to get to it (user POV)

- Tab `Unit Kerja` di navigasi `Navigasi Kepegawaian` dari `/pegawai`.
- URL `/unit-kerja`, atau `/unit-kerja#unit-<id>` untuk satker tertentu.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/admin.json`.
- Seed demo: 6 satker berkode BPS.

- **Pohon.** `page.goto("/unit-kerja")`. Heading level 1 `Unit Kerja`; teks
  `<n> satker` dengan n = satker berkode BPS di DB; panel menampilkan `Pilih
  node pada daftar untuk melihat detail.`
- **Pilih satker.** `page.locator("summary").filter({ hasText: "BPS Kabupaten
  Malinau" }).click()`. Teks petunjuk hilang dan `getByRole("link", { name:
  "Buka profil unit kerja" })` tampil.
- **Cari.** `getByRole("searchbox", { name: "Cari pegawai, formasi, atau satker" })`
  diisi `Nadya`; pegawai itu tampil dan summary Malinau hilang.
- **Bagan.** `getByRole("tab", { name: "Bagan" })`; judul kartu `Bagan organisasi`
  dan tidak ada `<summary>`. Kembali lewat tab `Daftar`.
- **Profil.** Klik tautan itu; URL `/unit-kerja/<uuid>` dan heading level 1
  memuat `Malinau`.
- **Bukti.** `-g unit-kerja` menulis `01-satker.db.json`, `02-pohon`,
  `03-node-malinau`, `03b-cari-nadya`, `03c-bagan`, `04-profil-malinau`.

## Gotchas

- Baris satker adalah `<summary>` di dalam `<details>`. ARIA snapshot
  Playwright hanya menampilkannya sebagai teks di `group`, tanpa role yang
  bisa dipakai `getByRole`. Journey memakai locator `summary` + teks.
- Satker di luar seed (tanpa `kode_bps`) tidak dihitung di ringkasan.
