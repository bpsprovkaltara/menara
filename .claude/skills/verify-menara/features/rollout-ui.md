# Rollout pola UI

Halaman di luar sampel awal mengikuti pola yang sama: `h1` sr-only bila
navigasi sudah menamai halaman, kartu filter `ListToolbar` di atas
`DataTableCard`, form tambah/ubah di drawer kanan, dan halaman detail dengan
seksi `SectionCard`. Setiap halaman dibuka oleh peran yang berhak.

## Sub-features

- `rollout-admin` Kenaikan Pangkat (ringkasan, periode, usulan), Perencanaan
  (ringkasan, antrean, katalog jabatan, pemetaan nama), Mutasi, Layanan
  (tiket, antrean), Sinkronisasi Tim, detail pegawai dan detail profil mutasi.
- `rollout-superadmin` Kelola Pengguna, API Client, Log Audit, Kesehatan Sistem.
- `rollout-kepala` Pegawai Unit, Persetujuan, Kandidat, Kondisi ABK.
- `rollout-pegawai` Data Saya.

## How to get to it (user POV)

- Menu sidebar dan tab modul masing-masing; detail lewat tautan baris pertama
  daftar Pegawai dan Profil per Pegawai.

## Driving it with Playwright

Preconditions: storage state `e2e/.auth/{admin,superadmin,kepala,pegawai}.json`; seed demo.

- **Tiap halaman, 1280×720 lalu 390×844.** Status < 400, `main` memuat tepat
  satu heading level 1, dan `scrollWidth` dokumen tidak melebihi lebar
  viewport (tabel lebar bergulir di wadahnya sendiri).
- **Bukti.** `-g rollout-ui` menulis `NN-<akun>-<url>-desktop|hp`.

## Gotchas

- Satu test memakai beberapa konteks browser (satu per akun); bukti tetap di
  satu folder karena `Bukti` hanya dibuat sekali.
