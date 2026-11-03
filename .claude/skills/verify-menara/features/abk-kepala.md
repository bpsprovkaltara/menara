# Kondisi ABK unit

KEPALA melihat kebutuhan pegawai (ABK Kepka 182/2024) dibanding pegawai yang
tersedia untuk unit yang dipimpinnya, per satuan kerja, dan berpindah tahun
kebutuhan.

## Sub-features

- `abk-rekap` menampilkan total kekurangan, kebutuhan, tersedia, terpetakan.
- `abk-per-satker` menampilkan tabel selisih per satuan kerja.
- `abk-tahun` mengganti tahun lewat chip `Tahun kebutuhan`.
- `abk-scope-kosong` menampilkan empty state saat KEPALA tanpa unit (belum
  dijourney; seed tidak punya akun KEPALA tanpa unit).

## How to get to it (user POV)

- Sidebar KEPALA, grup Proses: `Kondisi ABK` (`/kepala/abk`).
- URL `/kepala/abk?tahun=<yyyy>`.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/kepala.json` (kepala provinsi demo, scope tidak kosong).
- Seed demo ABK tahun 2025, 2026, 2027.

- **Rekap.** `page.goto("/kepala/abk")`. Heading level 1 `Kondisi ABK Unit
  Saya`; teks `Belum ada data ABK` tidak ada; `getByRole("group", { name:
  "Tahun kebutuhan" })` berisi tautan; tabel memuat baris `BPS Provinsi
  Kalimantan Utara`.
- **Ganti tahun.** Baca tahun aktif dari teks `KONDISI ABK — TAHUN <yyyy>`, klik
  tautan tahun lain di grup itu; URL `/kepala/abk?tahun=<lain>` dan judul
  memuat tahun baru.
- **Bukti.** `-g abk-kepala` menulis `01-rekap-default` dan
  `02-tahun-<yyyy>`.

## Gotchas

- Tahun default mengikuti tahun berjalan bila tersedia; jangan meng-hardcode
  tahun di assertion.
- Halaman tidak menulis DB; tidak ada bukti efek samping.
- Scope kosong (`[]`) wajib empty state eksplisit (`AGENTS.md`), tetapi seed
  tidak punya KEPALA tanpa unit. Prasyarat ini tidak ada di seed; sub-fitur
  `abk-scope-kosong` belum terverifikasi.
