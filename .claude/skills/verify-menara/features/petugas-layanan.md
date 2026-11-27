# Petugas layanan

ADMIN/SUPER_ADMIN membuka `/petugas-layanan`, menetapkan pegawai aktif sebagai
petugas layanan tiket satkernya (tanggal mulai, selesai opsional), dan
mengakhirinya. Hanya penetapan yang berlaku hari ini (kalender WITA) yang
memberi hak baca tiket satker. Daftar kosong setelah deploy: gerbang layanan
tertutup sampai diisi ([docs/operations.md](../../../../docs/operations.md)).

## Sub-features

- `petugas-tetapkan` form Satker, Pegawai, Tanggal mulai, Tetapkan.
- `petugas-status` kolom Status: Terjadwal, Berlaku, Berakhir.
- `petugas-akhiri` tombol Akhiri membuka tanggal selesai (setelah tanggal mulai) lalu Simpan.
- `petugas-peran` penolakan non-ADMIN hanya diuji di test route/halaman, belum dijourney.

## How to get to it (user POV)

- ADMIN/SUPER_ADMIN: tab `Petugas Layanan` pada bagian kepegawaian, atau `/petugas-layanan`.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/admin.json`; tabel `petugas_layanan` kosong (seed demo tidak mengisinya).

- **Tetapkan.** `getByLabel("Satker", { exact: true }).selectOption({ label: "BPS Provinsi Kalimantan Utara" })`,
  `getByLabel("Pegawai", { exact: true }).selectOption({ label: "Aulia Rahman, S.ST., M.Si." })` (aktif setelah satker dipilih),
  `getByLabel("Tanggal mulai").fill("2026-01-01")`, klik `Tetapkan`; teks "Petugas layanan ditetapkan.".
- **Akhiri.** Klik `getByRole("button", { name: /^Akhiri penetapan/ })`, isi
  `getByLabel(/^Tanggal selesai Aulia/)`, klik `Simpan`; sel status menjadi `Berakhir`.
- **Efek samping.** Query `petugas_layanan`: satu baris, `tanggal_selesai` terisi.
- **Bukti.** `-g petugas-layanan` menulis `01-sebelum.db.json` sampai `06-berakhir.png`.

## Gotchas

- ID pegawai demo seed (`10000000-0000-0000-0000-00000000000N`) bukan UUID RFC dan ditolak validasi `uuid()` route ("pegawaiId: UUID tidak valid"); produksi memakai UUID v4. Journey mengganti ID Aulia Rahman dengan UUID v4 sebagai prasyarat (`00-prasyarat-uuid.db.json`). Ini ketidakcocokan data seed, bukan kegagalan fitur.
- Tanggal "hari ini" server memakai WITA; tanggal mulai 2026-01-01 dan selesai 2026-06-30 membuat status akhir `Berakhir` selama jam mesin setelah 2026-06-30.
- `getByLabel("Pegawai")` tanpa `exact` ikut mencocokkan nav `Navigasi Kepegawaian` (strict mode).
- Label "Tanggal selesai" muncul dua kali (form tetapkan: "Tanggal selesai (opsional)"; form akhiri: "Tanggal selesai <nama>"): gunakan regex berawalan nama pegawai seperti di atas.
- Run ulang pada instance yang sama gagal pada prasyarat tabel kosong.
