# Dashboard

ADMIN membuka `/dashboard`; kepala halaman menampilkan sapaan, tanggal, dan
kontrol cakupan data (Seluruh Kaltara + tiap satker). Baris 1: jabatan
fungsional + golongan dan panel Perlu tindakan. Baris 2: piramida usia dan
kebutuhan ABK. Baris 3: agenda enam bulan dan aktivitas terakhir.

## Sub-features

- `hero-cakupan` kontrol segmen: yang aktif `aria-pressed="true"`, tanpa ikon
  centang.
- `papan-kebutuhan` baris satker adalah tombol; kliknya memilih satker yang
  sama dengan kontrol cakupan, klik lagi membatalkan.

## How to get to it (user POV)

- Menu `Dashboard`, atau URL `/dashboard` (PEGAWAI dialihkan ke `/saya`).

## Driving it with Playwright

Preconditions: storage state `e2e/.auth/admin.json`; seed demo.

- **Kepala.** `getByRole("group", { name: "Cakupan data" })` memuat tombol
  `Seluruh Kaltara` dengan `aria-pressed="true"` dan tanpa `svg`;
  `getByRole("navigation", { name: "Aksi cepat" })` tidak ada.
- **Region.** Enam region bernama: `pejabat fungsional`, `Perlu tindakan`,
  `Usia dan jenis kelamin`, `Kebutuhan pegawai menurut ABK …`,
  `Agenda enam bulan ke depan …`, `Aktivitas terakhir …`.
- **Ganti cakupan.** Klik tombol satker Malinau; tombol itu `aria-pressed` dan
  kalimat di kartu jabatan menyebut Malinau.
- **Cari top bar.** Klik placeholder `Cari halaman, pegawai…`; input fokus
  dengan satu cincin fokus membulat (tanpa kotak outline kedua di dalamnya).
- **Bukti.** `-g dashboard-hero` menulis `01-hero`, `02-hero-malinau`, dan
  `03-cari-fokus` (potongan sudut kiri kolom cari saat fokus, skala 3x;
  pembungkus input tanpa cincin sendiri).

## Gotchas

- Nama aksesibel tombol cakupan adalah nama panjang satker (`aria-label`),
  bukan label singkat yang terlihat.
- KEPALA dengan satu satker tidak melihat kontrol cakupan, dan tidak pernah
  melihat Aktivitas terakhir.
