# Konflik ABK dan koreksi

Observasi ketidakcocokan satker disimpan atomik bersama impor ABK. Peringatan
mengikuti kondisi pegawai/penugasan terkini; koreksi menghilangkan peringatan
namun mempertahankan asal observasi dan riwayat transisinya.

## Sub-features

- Preview/apply workbook sintetis dan masking NIP.
- Konflik terlihat di Peta Jabatan dan rekap satker.
- Impor ulang tidak menggandakan observasi.
- Koreksi satker berizin menghilangkan peringatan dan mencatat riwayat.

## How to get to it (user POV)

ADMIN membuka **Perencanaan → Import ABK**, meninjau preview, lalu menerapkan.
Peta Jabatan memfilter pegawai berstatus konflik. Koreksi memakai alur pegawai
berizin, bukan perubahan langsung database.

## Driving it with Playwright

Preconditions: instance baru berisi referensi dan akun uji tanpa data demo.
Cleanup instance lain terlebih dahulu, lalu:

```bash
VERIFY_REFERENCE_ONLY=1 .claude/skills/verify-menara/scripts/verify.ts launch
bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts -g abk-konflik
```

Journey `journeys/abk-konflik.spec.ts` memakai fixture mandiri
`tests/fixtures/abk-konflik.xlsx`, membuat pegawai lewat endpoint berizin,
dan membaca efek samping DB. Screenshot, ARIA, observasi, idempotensi, serta
riwayat koreksi disimpan di `test-results/verify/abk-konflik/`. Suite integrasi
juga memeriksa rollback, proyeksi, dan batas scope. Cleanup setelah drive.

## Gotchas

Launch default menanam demo dan sengaja ditolak oleh guard apply ABK.
Gunakan `VERIFY_REFERENCE_ONLY=1`; mengatur `SEED_DEMO_DATA=false` saja tidak
mengubah mode launcher. FileUpload memakai input berkas tersembunyi. Journey
menguji koreksi melalui HTTP aplikasi; query bukti database hanya membaca.
