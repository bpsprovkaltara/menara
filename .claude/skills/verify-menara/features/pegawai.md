# Daftar dan detail pegawai

ADMIN dan SUPER_ADMIN melihat seluruh pegawai di `/pegawai`, memfilter per
satuan kerja, mencari nama, NIP, atau jabatan, lalu membuka profil lengkap
seorang pegawai.

## Sub-features

- `pegawai-daftar` menampilkan jumlah dan tabel pegawai aktif.
- `pegawai-filter-satker` membatasi tabel ke satu satker.
- `pegawai-cari` menyaring tabel dengan teks bebas.
- `pegawai-detail` membuka profil `/pegawai/<id>`.

## How to get to it (user POV)

- Sidebar `Pegawai` (`/pegawai`).
- Tab `Pegawai` di navigasi `Navigasi Kepegawaian`.
- Pencarian global di banner (combobox `Pencarian global`), tidak dicakup
  journey ini.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/admin.json` dari project `setup`.
- Seed demo: 3 pegawai aktif, satu di BPS Kabupaten Malinau.

- **Daftar.** `page.goto("/pegawai")`. `getByRole("heading", { name:
  "Pegawai", level: 1 })` ada (kelas `sr-only`: tab aktif menamai halaman); teks `<n> pegawai terdaftar` dengan n =
  `count(*)` pegawai tanpa `deleted_at`; baris di rowgroup terakhir tabel = n.
- **Filter satker.** `getByRole("navigation", { name: "Satuan Kerja"
  }).getByRole("button", { name: "Malinau" })` lalu tombol itu
  `aria-pressed="true"` dan tabel tinggal 1 baris `BPS Kabupaten Malinau`.
- **Cari.** Kembali ke `Seluruh Kaltara`, tunggu tombol itu `aria-pressed` dan
  tabel kembali n baris, lalu isi `getByRole("searchbox", { name: "Cari pegawai" })` di kartu filter
  (di atas kartu tabel) dengan `Nadya`, tekan Enter; URL memuat `search=Nadya`, tabel tinggal
  1 baris, dan badge `Cari: Nadya` muncul. Tombol `Filter` membuka popover
  berisi combobox `Jenis jabatan` dan `Status kepegawaian`.
- **Detail.** `getByRole("link", { name: "Lihat detail Nadya Prameswari, SST"
  })`; URL `/pegawai/10000000-0000-0000-0000-000000000002`, heading level 1
  `Nadya Prameswari, SST`, NIP `199203152014102001` tampil.
- **Bukti.** `-g pegawai:` menulis `01-jumlah.db.json`, `02-daftar`,
  `03-filter-malinau`, `04-cari-nadya`, `05-detail`.

## Gotchas

- Halaman memakai streaming: tunggu heading, bukan `networkidle` (polling
  notifikasi membuat jaringan tidak pernah diam).
- Kotak `Cari` baru menyaring setelah form disubmit (Enter); mengetik saja
  tidak mengubah tabel. Tunggu URL memuat `search=`.
- Filter `-g pegawai` juga cocok dengan journey lain; pakai `-g pegawai:`.
- Seed hanya punya 3 pegawai, jadi paginasi dan filter `Jenis Jabatan`/`Status`
  belum terbukti. Butuh seed lebih besar (`db:generate-synthetic-pegawai`)
  sebelum memetakan paginasi.
