# Petugas layanan

ADMIN/SUPER_ADMIN membuka `/layanan/petugas` (rute lama `/petugas-layanan` dialihkan permanen), menetapkan pegawai aktif sebagai
petugas layanan tiket satkernya (tanggal mulai, selesai opsional), dan
mengakhirinya. Hanya penetapan yang berlaku hari ini (kalender WITA) yang
memberi hak baca tiket satker. Daftar kosong setelah deploy: gerbang layanan
tertutup sampai diisi ([docs/operations.md](../../../../docs/operations.md)).

## Sub-features

- `petugas-daftar` satu kartu, satu tabel dikelompokkan per satker (nama satker di baris pertama kelompok); satker tanpa petugas berbadge `Belum ada petugas`.
- `petugas-tetapkan` tombol `Tetapkan petugas` membuka drawer kanan (`FormSheet`): Satker, Pegawai, Tanggal mulai, Tetapkan.
- `petugas-status` kolom Status: Terjadwal, Berlaku, Berakhir.
- `petugas-akhiri` tombol Akhiri membuka dialog tanggal selesai (setelah tanggal mulai) lalu Simpan.
- `petugas-peran` penolakan non-ADMIN hanya diuji di test route/halaman, belum dijourney.

## How to get to it (user POV)

- ADMIN/SUPER_ADMIN: tab `Petugas Layanan` di modul Layanan (setelah Tiket Saya dan Antrean), atau `/layanan/petugas`.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/admin.json`; tabel `petugas_layanan` kosong (seed demo tidak mengisinya).

- **Tetapkan.** Klik tombol `Tetapkan petugas`; di `getByRole("dialog", { name: "Tetapkan petugas layanan" })` klik combobox `Satker` (exact) lalu option
  `BPS Provinsi Kalimantan Utara`; combobox `Pegawai` (aktif setelah satker dipilih) lalu option
  `Aulia Rahman, S.ST., M.Si.`; tanggal mulai lewat `pilihTanggalBulanLalu` pada
  `getByRole("group", { name: "Tanggal mulai" })`; klik `Tetapkan` (exact); dialog tertutup dan sel status `Berlaku` tampil.
- **Akhiri.** Klik `getByRole("button", { name: /^Akhiri penetapan/ })`; di dialog `Akhiri penetapan`
  pilih tanggal pada group `Tanggal selesai`, klik `Simpan`; dialog tertutup dan sel status menjadi `Berakhir`.
- **Efek samping.** Query `petugas_layanan`: satu baris, `tanggal_selesai` terisi.
- **Bukti.** `-g petugas-layanan` menulis `01-sebelum.db.json` sampai `06-berakhir.png`.

## Gotchas

- ID pegawai demo seed (`10000000-0000-0000-0000-00000000000N`) bukan UUID RFC dan ditolak validasi `uuid()` route ("pegawaiId: UUID tidak valid"); produksi memakai UUID v4. Journey mengganti ID Aulia Rahman dengan UUID v4 sebagai prasyarat (`00-prasyarat-uuid.db.json`). Ini ketidakcocokan data seed, bukan kegagalan fitur.
- Tanggal "hari ini" server memakai WITA. Journey memilih tanggal 1 dan 2 bulan lalu lewat kalender, jadi status akhir selalu `Berakhir`.
- Select dan tanggal memakai komponen DS (Radix Select, DatePicker popover): tidak ada `selectOption`/`fill`. DatePicker belum menerima id/aria (issue DS #32), jadi pegangannya `role=group` bernama label.
- `getByLabel("Pegawai")` tanpa `exact` ikut mencocokkan nav `Navigasi Kepegawaian` (strict mode).
- Form Tetapkan ada di drawer kanan (`FormSheet`, tetap `role=dialog`), form Akhiri di `FormDialog`: batasi pencarian kontrol ke drawer/dialognya agar label "Tanggal selesai" dan tombol "Tetapkan" tidak bentrok dengan trigger di halaman.
- Run ulang pada instance yang sama gagal pada prasyarat tabel kosong.
