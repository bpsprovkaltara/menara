# Kartu filter halaman daftar

ADMIN membuka halaman daftar; di atas konten ada satu kartu filter
(`ListToolbar`): chip satker yang bisa digeser, kolom cari yang melebar,
tombol `Filter (n)` bila ada filter sekunder, aksi halaman, lalu baris
ringkasan dengan badge filter aktif dan Reset. Judul halaman hanya `h1`
sr-only karena tab modul sudah menamainya.

## Sub-features

- `kartu-filter-cari` halaman dengan cari: Status Data, PAK per Pegawai,
  Profil per Pegawai, Peta Jabatan, Rencana.
- `kartu-filter-chip` halaman tanpa cari (Penempatan, Proyeksi): hanya chip
  dan ringkasan, tanpa baris kedua.

## How to get to it (user POV)

- Tab modul Kepegawaian › Status Data, Kenaikan Pangkat › Data per Pegawai,
  Mutasi › Profil per Pegawai, Perencanaan › Peta Jabatan / Penempatan /
  Proyeksi / Rencana.

## Driving it with Playwright

Preconditions: storage state `e2e/.auth/admin.json`; seed demo.

- **Tiap halaman.** `main` memuat tepat satu heading level 1, navigation
  `Satuan Kerja` (deret chip), dan searchbox bernama sesuai halaman (atau tanpa
  searchbox di Penempatan/Proyeksi).
- **Peta Jabatan.** Pada viewport 1280px tabel formasi tidak meluap dari
  wadahnya (`scrollWidth <= clientWidth`) dan header `Terisi` terlihat, tidak
  tertutup kolom Aksi yang menempel kanan.
- **Bukti.** `-g kartu-filter-daftar` menulis `01-status-data` sampai
  `07-rencana`.

## Gotchas

- `/perencanaan/rencana` dialihkan ke halaman detail periode aktif; tab
  periode berada di atas kartu filter.
