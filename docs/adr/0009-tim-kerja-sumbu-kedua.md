# 2026-08-24 — Tim Kerja sebagai Sumbu Kedua Penempatan Pegawai

- **Status:** Digantikan oleh `0018-kinara-penulis-tim-petugas-layanan-berdiri-sendiri.md` (modul tim dihapus, #80). Dulu: Diterima — direvisi sebagian 2026-09-03
- **Tanggal:** 2026-08-24
- **Direvisi 2026-09-03:** keputusan #2 (PRIMARY/SECONDARY) dan instance-per-unit
  (keputusan #1 `tim_kerja` per unit) serta keputusan #4 (`LUAR_SATKER`) oleh
  `2026-09-03-tim-seragam-jabatan-penugasan.md`. Sumbu kedua tetap berlaku.
- **Konteks:** Modul Tim Kerja (spec `docs/superpowers/specs/2026-08-24-tim-kerja-design.md` v2)

## Konteks

Menara memodelkan penempatan pegawai lewat satu sumbu: `Pegawai.unitKerjaId` +
jabatan/formasi. Realita BPS punya sumbu kedua — **tim kerja** (sosial,
produksi, nerwilis, IPDS, humas, dll) — yang belum terwakili. Pegawai bekerja
di tim, pindah antar tim, dan ditarik ke satgas lintas satker sambil memegang
tim utamanya. ADR `2026-08-23-dua-sumbu-periode.md` sudah menetapkan semangat
"dua sumu dihubungkan lewat turunan, bukan dipaksa menyatu"; modul ini
 menerapkan semangat yang sama untuk penempatan.

KIPAPP adalah source of truth tim di lingkungan BPS pusat, tapi akses
organisasi ini terbatas satker provinsi dan di balik SSO + VPN FortiClient,
sedangkan Menara butuh seluruh satker Kaltara. Karena itu Menara membangun
master tim sendiri; integrasi ke Kinara **ditunda** (lihat "Konsekuensi").

## Keputusan

1. **Tim adalah entitas kelas satu**, bukan kolom di `pegawai`. Tiga tabel
   baru: `fungsi_tim` (referensi), `tim_kerja` (instance per unit), `keanggotaan_tim`
   (baris berperiode per pegawai). Sumbu unit kerja (`Pegawai.unitKerjaId`) tidak
   disentuh.
2. **Dua jenis keanggotaan dengan aturan lintas satker berbeda.** `PRIMARY`
   (tim utama, maksimal satu aktif, wajib dalam subtree unit tim) dan
   `SECONDARY` (penugasan tambahan, boleh banyak, boleh lintas satker). Ini
   mencerminkan realita satgas provinsi yang menarik pegawai kab/kota.
3. **Partial unique index PostgreSQL**, bukan `@unique` Prisma. Idiom repo
   cenderung menegakkan invariant di use case, tapi di sini tabel baru tanpa
   baris legacy sehingga constraint aman dan tetap aditif. Partial index
   menjaga **hanya baris aktif** (`tgl_selesai IS NULL`, `deleted_at IS NULL`)
   — `@unique` Prisma membuat full non-partial index yang salah semantik untuk
   soft-delete + keanggotaan berperiode. `upsert by kode` pun tidak bisa dipakai
   karena itu; seed memakai find-then-create.
4. **Anomali dilaporkan, bukan diperbaiki otomatis.** Pegawai mutasi keluar
   satker dengan `PRIMARY` masih terbuka → ditandai `LUAR_SATKER`, tetap
   tampil. Mengikuti pola `drift` di `src/shared/lib/kepemimpinan-unit.ts`.
   Sistem tidak mengubah data historis diam-diam.
5. **`keanggotaan_tim` append-only, tanpa `deletedAt`, id tidak dipakai ulang.**
   Inilah yang membuat tabel ini **sudah berbentuk log kejadian berperiode**,
   sehingga outbox sync ke Kinara bisa dibangun belakangan tanpa backfill
   mahal. Yang wajib dijaga selama rilis pertama: jangan tambah `deletedAt`,
   jangan `update` `tglMulai` baris yang sudah ada.
6. **Integrasi Kinara ditunda meski audit merekomendasikan sebaliknya.** Audit
   `docs/audits/2026-08-24-menara-kinara-tim-kerja-integration-audit.md`
   merekomendasikan Menara sebagai satu-satunya writer membership, tapi premis
   itu gugur: impor KIPAPP di Kinara sudah aktif sebagai writer ketiga
   (`kinara/src/application/services/kipapp/kipapp-import-service.ts`). Akses
   KIPAPP terbatas provinsi membuat rekomendasi itu tidak bisa jadi acceptance
   criteria sekarang. Kolom kunci eksternal (`kodeEksternal`) dan asal baris
   (`sumber`) sudah disiapkan di migrasi pertama supaya integrasi menyusul
   sebagai perubahan aditif. Temuan drift Kinara dicatat di spec §17.2 untuk
   pemilik Kinara.
7. **Guard GET bukan `requireHrRead()`.** Spec §9 tabel route menulis
   `requireHrRead()` untuk GET, tapi `HR_READ_ROLES = [SUPER_ADMIN, ADMIN]`
   (`src/shared/lib/roles.ts`) — KEPALA ditolak, bertentangan dengan spec §3.7
   ("KEPALA baca saja") dan §10.1. Deviasi: GET memakai
   `requireDashboardRead()` + `resolveUnitScopeForSession()`, mengikuti pola
   established `api/v1/dashboard/statistik-sdm/route.ts` dan
   `api/v1/rekomendasi/route.ts`. Ini koreksi typo internal spec.

## Konsekuensi

- Menara master de-facto sumbu tim, diisi admin manual untuk seluruh satker.
  Volume besar → impor Excel jadi kandidat rilis kedua (alur preview→apply
  seperti ABK/PAK).
- `kodeEksternal` + `sumber` ada sejak migrasi pertama; pemetaan tim Menara ↔
  KIPAPP di Kinara bisa dilakukan tanpa migrasi baru saat integrasi jadi.
- Cutover Kinara makin mahal selama ditunda (Kinara terus menumbuhkan data
  dari KIPAPP); mitigasi = `kodeEksternal` siap sejak awal.
- Hak akses berbasis ketua tim sengaja **ditolak** sekarang — itu perubahan
  sumbu authorization yang butuh threat review sendiri, bukan tambalan di use
  case keanggotaan.
