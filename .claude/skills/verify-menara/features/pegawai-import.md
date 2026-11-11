# Impor daftar pegawai

Dialog Import Excel yang sudah ada mempertahankan Gabung aman untuk ADMIN,
dan memberi Snapshot penuh berkonfirmasi kepada SUPER_ADMIN, dengan tombstone
konsisten terhadap snapshot publik.

## Sub-features

- Workbook sintetis `tests/fixtures/pegawai-impor.xlsx`, tanpa roster private.
- Gabung aman tepat 20 MB melewati proxy, tanpa menambah baris/kolom parser.
- Penolakan Snapshot penuh melalui request ADMIN langsung.
- Snapshot penuh menghapus lunak hanya pegawai fixture; key konsumen dibuat lewat UI.

## How to get to it (user POV)

ADMIN membuka **Pegawai → Import Excel** dan meninjau preview Gabung aman.
SUPER_ADMIN memilih Snapshot penuh setelah meninjau dampak dan mengonfirmasi.

## Driving it with Playwright

Preconditions: instance verify baru dari launch default, dengan demo dan akun uji.

```bash
bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts -g pegawai-import
```

Journey `journeys/pegawai-import.spec.ts` menyimpan screenshot/ARIA,
konfirmasi wajib, efek samping DB, dan konsistensi Sync API di
`test-results/verify/pegawai-import/`. Key disamarkan dan tidak disimpan.
Penonaktifan akun, relasi historis, stale preview, penolakan identitas
soft-deleted, dan rollback audit juga diperiksa suite integrasi terkait.

## Gotchas

FileUpload memakai input berkas tersembunyi; journey memakai `input[type="file"]`.
Dialog dipilih melalui heading anak. Gunakan instance baru: fixture yang sudah
menjadi tombstone tidak boleh dipulihkan diam-diam. Semua pegawai demo semula
dipertahankan dalam berkas snapshot. Cleanup instance setelah drive.
