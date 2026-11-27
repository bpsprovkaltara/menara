# Sinkronisasi tim Kinara dan riwayat tim

ADMIN/SUPER_ADMIN membuka `/sistem/sinkronisasi-tim`, menekan "Sinkronkan
sekarang", dan Menara menarik keanggotaan tim dari Sync API Kinara ke salinan
baca (`kinara_tim_keanggotaan`). Riwayat tim lalu tampil di panel "Riwayat Tim"
pada `/pegawai/:id` (dan `/saya` untuk PEGAWAI). Route cron
`POST /api/cron/sinkronisasi-tim` memakai pintu masuk yang sama dengan tombol.
Menara tidak menulis tim; hanya layanan sinkronisasi yang menulis salinan.

## Sub-features

- `sinkron-snapshot` tombol memuat snapshot awal (tanpa cursor) dan menyatakan "Sinkronisasi berhasil.".
- `sinkron-salinan` baris salinan terisi, pegawai cocok lewat NIP, keadaan `SUCCESS`, audit `kinara_tim_sync`.
- `riwayat-tim-profil` panel Riwayat Tim di profil pegawai memuat tim sebagai baris.
- `cron-sinkron` route cron: 401 tanpa/salah rahasia, 200 dengan `CRON_SECRET`.
- `sinkron-pemulihan` tombol "Muat ulang penuh (pemulihan)", `sinkron-changes` dari cursor, dan riwayat di `/saya` belum dijourney.
- `riwayat-tim-kepala` belum ada: KEPALA tidak punya halaman yang menampilkan riwayat tim.

## How to get to it (user POV)

- ADMIN/SUPER_ADMIN: sidebar grup Sistem, `Sinkronisasi Tim`; profil pegawai lewat `Pegawai`.
- Scheduler: `POST /api/cron/sinkronisasi-tim` dengan `Authorization: Bearer $CRON_SECRET`.

## Driving it with Playwright

Preconditions:

- Storage state `e2e/.auth/admin.json`.
- Instance dari `launch` yang dijalankan dengan `KINARA_BASE_URL`, `KINARA_SYNC_API_KEY`
  (sama dengan `FAKE_KINARA_KEY`), dan `CRON_SECRET`; `CRON_SECRET` yang sama
  diekspor ke proses Playwright. Kinara palsu: `FAKE_KINARA_KEY=<kunci>
  .claude/skills/verify-menara/scripts/fake-kinara.ts <port> 199203152014102001`
  (NIP statistisi demo; ganti dengan `VERIFY_KINARA_NIP`). Tabel salinan harus kosong.

- **Sinkron.** `page.goto("/sistem/sinkronisasi-tim")`, klik `getByRole("button",
  { name: "Sinkronkan sekarang" })`, tunggu teks "Sinkronisasi berhasil.".
- **Salinan.** Query `kinara_tim_keanggotaan`: dua baris (`Tim Contoh`, `Tim Lama`)
  ber-`pegawai_id`; `kinara_tim_sync_state.status = SUCCESS`.
- **Riwayat.** `page.goto("/pegawai/<id>")`, panel `Riwayat Tim` memuat kedua tim.
- **Cron.** `request.post("/api/cron/sinkronisasi-tim")` tanpa header: 401; dengan Bearer rahasia: 200 `BERHASIL`.
- **Bukti.** `-g sinkronisasi-tim` menulis `01-sebelum.db.json` sampai `09-keadaan-setelah-cron.db.json`, `02/03` layar sinkron, `07` profil.

## Gotchas

- Ini Kinara PALSU berisi contoh payload (`tests/fixtures/kinara/`): membuktikan sisi Menara, bukan impor `tim_matriks` di Kinara asli.
- Kunci dan rahasia hanya lewat env; jangan menaruhnya di bukti. Bukti hanya memuat baris salinan dan ringkasan.
- Panel tidak punya role region atau `section`: pegangan lewat teks "Riwayat Tim" dan nama tim (`getByText(..., { exact: true })`).
- Run ulang pada instance yang sama gagal pada prasyarat tabel kosong; cleanup men-drop DB verify.
