# Modul: Proyeksi PAK

Menghitung akumulasi Angka Kredit fungsional dan bulan perkiraan mencapai ambang kenaikan pangkat. Sumber analisis historis Proyeksi PAK.xlsx: Data Pegawai,Nilai PAK,AK2024,PAK2025/2026 dan sheet referensi. Mesin murni di src/shared/utils/pak.ts; anchor dan AK aktual disimpan, hasil proyeksi dihitung.

## Model dan cakupan

PenetapanPak menyimpan anchor/konvensional/integrasi dan tanggal. AkBulanan menyimpan input/final AK serta sumber MANUAL/SKP per bulan; skp_tahunan sudah dihapus. Referensi golongan,jenjang_jabatan,predikat_skp,ak_fungsional. SkenarioProyeksi/DetailSkenarioProyeksi menyimpan asumsi, bukan mengganti anchor historis. PNS/PPPK dibedakan; tidak menganggap PPPK memiliki ambang kenaikan pangkat PNS.

## Rumus dan batas

```text
AK tahunan = koefisienTahunan × pengali
AK bulanan = AK tahunan / 12
PAK bulan n = nilaiPakAwal + AK bulanan × n
nilaiPakAwal = nilaiPakLama + nilaiAkIntegrasi
```

Contoh Ahli Madya37.5 × Sangat Baik1.5 =56.25/tahun,4.6875/bulan. hitungProyeksiPak membulatkan4desimal dan memberi12bulan,PAK akhir tahun,bulan pertama mencapai batasAtas. Ambang null atau belum tercapai menghasilkan bulanKenaikanPangkat null. hitungProyeksiBulanan mengakumulasi AK aktual per bulan; input manual mengalahkan turunan SKP melalui hitungAkFinal.

Mode skenario: FIXED_PREDIKAT,CUSTOM_BULANAN,MANUAL_AK,AKTUAL_PLUS_PROYEKSI. Proyeksi multi-tahun memakai callback AK per bulan dan batas horizon; asumsi masa depan harus terlihat sebagai proyeksi, bukan kepastian promosi. Pemilihan anchor/tanggal dan kelayakan lain ada pada use case/contract test.

## Mengapa dihitung

Sheet AK2024 historis memiliki #REF!; formula dalam sel rentan drift. Menyimpan anchor dan input aktual serta menghitung hasil lewat fungsi yang diuji menjaga keterlacakan. [ADR0004](../adr/0004-computed-projections.md) menjelaskan keputusan awal; evolusi input ada pada migration/schema.

## API dan layar

CRUD /api/v1/penetapan-pak, /api/v1/ak-bulanan; GET /api/v1/pegawai/:id/proyeksi-pak, route skenario-proyeksi dan usulan/rekomendasi sesuai [inventaris API](../api.md). /api/v1/skp-tahunan bukan endpoint aktif. UI berada di /kenaikan-pangkat dan detail pegawainya, bukan rancangan lama /pak. Input invalid/actor/scope dan anchor boundary ditest pada pak-engine,pak-anchor,pak-projection-use-cases.

## Impor dan integritas

Workbook .xls/.xlsx20MB, ADMIN/SUPER_ADMIN, preview sebelum apply. Blocker anchor/referensi/golongan/jabatan/canonical drift harus selesai. SHA-256 identitas batch; APPLIED mengembalikan alreadyApplied. Referensi,anchor,audit,status batch atomik; preview/laporan mask NIP/PII. [Database](../database.md), [API](../api.md), [operations](../operations.md).

Nama berkas pada deskripsi anchor bukan identitas bisnis: mengganti nama
berkas dengan isi/hash yang sama tetap merupakan replay. Nilai kanonis,
tanggal, pegawai, dan provenance sheet/baris tetap diperiksa terhadap drift.

## Pembuktian tanpa workbook private

`tests/fixtures/pak-sintetis.xlsx` adalah workbook deterministik enam sheet:
`Bulan`, `Jafung`, `Nilai SKP`, `AK_Fungsional`, `Daftar Pegawai (New)`,
dan `PAK 2026`. Semua identitas sintetis. Dua anchor 2025 bernilai 50 dan
90; proyeksi dibalik urutannya dan memuat cache 888/999 yang tidak boleh
menggantikan anchor. Pembuat dan varian anomali berada di
`tests/helpers/pak-workbook.ts`.

- Parser/buffer: `bun run test:unit tests/pak-workbook-import.test.ts tests/import-buffer-parsers.test.ts tests/pak-database-import.test.ts`.
- DB disposable: `bun run test:integration tests/pak-workbook.integration.test.ts`.
  Membuktikan masking penolakan, referensi wajib, rollback setelah anchor
  pertama, audit/status batch, dan replay SHA-256 sesudah nama file berubah.
- UI aktual: `bun run test:e2e e2e/pak-import.spec.ts --project chromium`.
  Chromium headless masuk sebagai ADMIN, mengunggah fixture di dialog
  Import PAK, meninjau preview, apply, lalu mengulang tanpa duplikasi.
  Hasil tampilan dan anchor/audit tersimpan diperiksa bersama. Harness
  menyiapkan akun serta referensi pada DB `*_test` disposable; tidak
  membutuhkan data produksi, workbook private, atau sesi browser pengguna.
