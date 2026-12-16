# Hero dashboard

ADMIN membuka `/dashboard`; hero menampilkan sapaan, chip cakupan data
(Seluruh Kaltara + tiap satker), total pegawai, pemenuhan ABK, dan status
kepegawaian. Tidak ada deret aksi cepat.

## Sub-features

- `hero-cakupan` chip cakupan: yang aktif berwarna aksen (oranye) dan
  `aria-pressed="true"`, tanpa ikon centang.

## How to get to it (user POV)

- Menu `Dashboard`, atau URL `/dashboard` (PEGAWAI dialihkan ke `/saya`).

## Driving it with Playwright

Preconditions: storage state `e2e/.auth/admin.json`; seed demo.

- **Hero.** `getByRole("group", { name: "Cakupan data" })` memuat tombol
  `Seluruh Kalimantan Utara` dengan `aria-pressed="true"` dan tanpa `svg`;
  `getByRole("navigation", { name: "Aksi cepat" })` tidak ada.
- **Ganti cakupan.** Klik tombol satker Malinau; tombol itu `aria-pressed`.
- **Cari top bar.** Klik placeholder `Cari halaman, pegawai…`; input fokus
  dengan satu cincin fokus membulat (tanpa kotak outline kedua di dalamnya).
- **Bukti.** `-g dashboard-hero` menulis `01-hero`, `02-hero-malinau`, dan
  `03-cari-fokus` (potongan sudut kiri kolom cari saat fokus, skala 3x;
  pembungkus input tanpa cincin sendiri).

## Gotchas

- Nama aksesibel chip adalah nama panjang satker (`aria-label`), bukan label
  singkat yang terlihat.
