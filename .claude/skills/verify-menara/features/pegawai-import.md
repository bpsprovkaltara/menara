# pegawai-import

## Tujuan

Buktikan dialog Import Excel yang sudah ada: ADMIN memakai Gabung aman,
SUPER_ADMIN meninjau dampak Snapshot penuh, konfirmasi wajib, dan tombstone
konsisten dengan snapshot publik. Fixture `tests/fixtures/pegawai-impor.xlsx`
sepenuhnya sintetis dan tidak bergantung pada roster private.

## Jalankan

Setelah `verify.ts launch`, jalankan:

```bash
bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts -g pegawai-import
```

Jalankan pada instance verify baru. Journey menambahkan satu pegawai sintetis
melalui UI, mempertahankan seluruh roster demo semula dalam workbook snapshot,
lalu menghapus lunak hanya pegawai fixture. Jangan memakai ulang instance yang
sudah menyimpan tombstone fixture: impor memang tidak memulihkan identitas itu.
Workbook unggahan Gabung aman diperbesar menjadi tepat 20 MB lewat metadata
sintetis, tanpa menambah baris/kolom. Ini membuktikan pengangkutan multipart
melewati proxy Next dan batas UI/server, bukan hanya helper validasi file.

## Bukti

`test-results/verify/pegawai-import/` memuat screenshot dan ARIA preview,
konfirmasi wajib, hasil apply, query efek samping, dan ringkasan konsistensi
Sync API. API client diterbitkan melalui UI SUPER_ADMIN; key tidak dicetak atau
disimpan dalam bukti. ADMIN juga memanggil endpoint Snapshot penuh langsung
dan harus menerima 403. Query DB hanya membaca state instance disposable.

Penonaktifan akun terkait, relasi historis, stale preview, replay idempoten,
penolakan identitas soft-deleted, dan rollback setelah kegagalan audit dibuktikan
oleh `tests/pegawai-import.integration.test.ts` pada DB tersendiri. Journey ini
bukan klaim bahwa test atau browser sudah dijalankan.

## Gotchas

Input berkas tersembunyi diakses dengan `input[type="file"]`, karena FileUpload
membuka pemilih berkas sistem. Dialog dipilih lewat heading anak sampai komponen
FormDialog menyediakan accessible name. Seluruh baseline demo harus mempunyai
NIP numerik dan satker BPS yang dikenali parser; jangan melonggarkan parser demi
membuat fixture lolos.
