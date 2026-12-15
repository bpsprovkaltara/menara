# Perbaikan UI kecil

Sisa temuan rollout UI: kartu antrean Ringkasan Kenaikan Pangkat membuka
daftar usulan yang benar-benar terfilter, status usulan tak dikenal di URL
tidak membuat galat, tautan Atasan membuka detail atasan, dan Nonaktifkan
Akun meminta konfirmasi.

## Sub-features

- `antrean-kp` Kartu Siap Diusulkan dan Sudah Diusulkan memakai
  `?status=`; Perlu Dokumen bukan tautan (kohort pegawai, tanpa daftar setara).
- `status-usulan-tak-dikenal` `/kenaikan-pangkat/usulan?status=BOGUS` tetap 200.
- `atasan-detail` Tautan Atasan di detail pegawai ke `/pegawai/<id atasan>`.
- `nonaktifkan-akun` Kelola Pengguna → Kelola → Nonaktifkan Akun →
  `ConfirmDialog`; Aktifkan Akun langsung.

## How to get to it (user POV)

- Kenaikan Pangkat › Ringkasan, bagian Antrean Tindak Lanjut.
- Pegawai › detail pegawai › Kepegawaian › Atasan.
- Sistem › Kelola Pengguna › Kelola (baris pengguna berdata pegawai).

## Driving it with Playwright

Preconditions: storage state `e2e/.auth/{admin,superadmin}.json`; seed demo dan akun uji.

- **Antrean KP.** Region `Antrean Tindak Lanjut` hanya punya tautan
  `?status=SIAP_USUL` dan `?status=DIUSULKAN`; klik Siap Diusulkan mendarat
  di URL terfilter.
- **Status tak dikenal.** Respons 200 dan tepat satu `h1`.
- **Atasan.** Detail Statistisi Muda (demo) menaut ke Kepala Provinsi; klik
  membuka detailnya.
- **Nonaktifkan akun.** Buat pegawai + akun baru lewat UI (UUID v4 asli) agar
  tidak bergantung pada ID seed demo; Batal → `users.is_active` tetap `true`;
  konfirmasi → `false`; Aktifkan Akun → kembali `true`.
- **Bukti.** `-g perbaikan-ui-kecil` menulis `01`–`08` (PNG, ARIA, DB).

## Gotchas

- ID fixture seed demo (`10000000-...`, `30000000-...`) bukan UUID v4 RFC 4122
  sehingga ditolak `z.string().uuid()` Zod v4 di `account-actions.ts`; journey
  membuat pegawai + akun baru lewat UI.
