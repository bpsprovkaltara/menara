# Katalog Jabatan Kanonis — Implementation Plan

- **Tanggal:** 2026-08-28
- **Status:** Disetujui, siap dieksekusi
- **Branch/base:** `main` (`4e65a52`), working tree kotor oleh pekerjaan orang
  lain — lihat §2
- **Lingkup:** Urutan eksekusi, batas commit, dan verifikasi per potongan untuk
  `2026-08-28-katalog-jabatan-kanonis-design.md`.

Dokumen ini **tidak mengulang** desainnya. Bentuk model, aturan normalisasi,
tabel kasus test, dan alasan tiap keputusan ada di design doc; yang di sini
adalah urutan mengerjakannya, apa yang harus benar sesudah tiap langkah, dan
kapan berhenti minta keputusan.

Dua dokumen ini dipakai bersama. Kalau keduanya berbeda, **design doc yang
menang** untuk soal bentuk dan alasan; dokumen ini yang menang untuk soal
urutan dan batas commit.

---

## 1. Yang sudah selesai sebelum plan ini dimulai

Langkah 0 di design doc **sudah dijalankan** pada 2026-08-28. Jangan diulang.

Dry-run `pnpm db:import-abk` menghasilkan Blocker 0 dan 190 penugasan belum
dibuat — pengisian awal ABK memang belum pernah diterapkan. Sesudah `--apply`
(dua kali, sebelum dan sesudah mutasi Intan/Sonny), keadaan database dev
`localhost:5432/menara` sekarang:

```
pegawaiAktif    196   (193 roster + 3 data demo SEED_DEMO_DATA)
penugasanAktif  195
tanpaPenugasan    1   (Rahadyan Saktyo Arzaqi, PNS_TB — bucket tugas belajar)
```

Cabang "Belum terpetakan" di `/unit-kerja` **kosong**. Itu berarti gejala asal
sudah hilang, dan seluruh sisa rencana ini adalah pembenahan struktur — bukan
pemadam kebakaran. Kalau ada tekanan memangkas lingkup, itu boleh dipangkas;
yang tidak boleh adalah memangkasnya diam-diam tanpa memberi tahu pemilik.

Dua bug ditemukan dan diperbaiki sepanjang Langkah 0. Keduanya **belum
di-commit** dan jadi Tugas 0 di bawah.

### 1.1 `pnpm db:import-abk` dan `db:import-pak` mati sejak `6672fd6`

`6672fd6` memindahkan dokumen ke `docs/resources/` dan menyinkronkan fixture
test, tapi dua skrip CLI ketinggalan: `scripts/import-abk.ts` dan
`scripts/import-pak.ts` masih menunjuk `docs/`. Keduanya gagal `ENOENT`.
Sudah diperbaiki.

### 1.2 Setiap mutasi pegawai lewat CRUD gagal — `P2010`

`lockOutbox` memanggil `$queryRaw` pada `pg_advisory_xact_lock()`, yang
mengembalikan tipe `void`; `@prisma/adapter-pg` 7.8 tidak bisa mendekodenya dan
melempar `UnsupportedNativeDataType`. Karena `recordPegawaiChange` dan
`recordPegawaiChanges` selalu memanggilnya, **semua** create/update/delete
pegawai gagal saat dijalankan sungguhan.

Reproduksi minimal terhadap DB dev:

```
queryRaw      : GAGAL — UnsupportedNativeDataType
executeRaw    : OK
queryRaw+cast : OK
```

Diperbaiki jadi `$executeRaw` — menjalankan pernyataan yang sama tanpa membaca
hasil; lock tetap dipegang sampai commit.

**Kenapa lolos selama ini, dan pelajaran untuk sisa plan ini:** satu-satunya
test yang menjalankan lock sungguhan adalah
`tests/pegawai-outbox-concurrency.integration.test.ts`, dan ia **skip** tanpa
`menara_test`. Test kontrak lain memakai objek tiruan berkunci `$queryRaw`,
jadi ikut hijau. Objek tiruan yang menyalin nama method **tidak membuktikan
method itu berjalan di adapter sungguhan**. Setiap kali plan ini menambah
interaksi Prisma yang baru, tanya dulu: apakah ini terbukti oleh test yang
benar-benar jalan di sini, atau hanya oleh tiruan?

### 1.3 Mutasi Intan dan Sonny

Keduanya pindah ke BPS Provinsi per 2026-05-01 (terbaca di
`docs/resources/Daftar Pegawai_19 Mei 2026.xls`: `Kode.Org` 92000,
`Wilayah` "Prov. Kalimantan Utara"). Database dev diperbarui lewat
`resolveUpdatePegawaiUseCase()` supaya invariant outbox terjaga — changelog
`UPSERT` / `crud-api` tercatat untuk keduanya. Roster
`prisma/seed-data/pegawai.json` dan fixture `kepka-182-abk.json` ikut
diperbarui supaya baseline reproducible; `satkerConflict` 2 → 0.

Tiga test disesuaikan. `tests/abk-import.test.ts` tidak kehilangan coverage
deteksi konflik: kasusnya dibangun ulang di memori dengan mengembalikan wilayah
satu pegawai ke Nunukan.

---

## 2. Prasyarat eksekusi

**Working tree kotor.** `main` sedang memuat pekerjaan orang lain (dashboard
redesign, kesehatan-data, tim-filter-bar, abk-presenters, selisih-badge,
`src/shared/utils/{pemenuhan,selisih}.ts`, `.impeccable/`, `plans/`,
`docs/audits/`). Tidak ada yang beririsan dengan lingkup ini, tapi **jangan
ikut terbawa ke commit mana pun**. Kerjakan di worktree terpisah kalau perlu:

```bash
git worktree add ../menara-katalog-jabatan -b feat/katalog-jabatan main
```

**Berkas yang mungkin bentrok.** `src/shared/utils/` sudah dipakai orang lain
untuk `pemenuhan.ts` dan `selisih.ts` (masih untracked). Berkas baru
`nama-jabatan.ts` masuk folder yang sama — periksa dulu apakah keduanya sudah
ter-commit sebelum menambah, dan jangan menyentuh isinya.

**Migrasi.** DB dev lokal `menara` pernah disinkronkan dengan `prisma db push`
selama pengerjaan Periode Perencanaan, sehingga `_prisma_migrations` bisa
menyimpang dari keadaan objek nyata. Untuk plan ini **pakai `prisma migrate
dev` sejak awal, jangan `db push` dulu lalu dibuatkan berkas migrasi**. Kalau
sebuah migrasi gagal dengan 42P07, bandingkan isi berkas migrasi dengan keadaan
DB objek per objek — termasuk CHECK constraint lewat `pg_constraint` — sebelum
memakai `migrate resolve --applied`; `--rolled-back` hanya mengulang statement
yang sama dan gagal lagi.

Migrasi terakhir yang ada: `20260824000000_add_tim_kerja`. Penamaan migrasi
baru mengikuti pola `YYYYMMDDHHMMSS_<deskripsi_snake_case>`.

**Batas kewenangan agent.** Agent menulis migrasi tapi **tidak menjalankannya**
ke database mana pun selain `menara_test`. `migrate dev`, `db push`, seed,
backfill, dan `--apply` adalah keputusan pemilik. Agent melaporkan perintah
yang perlu dijalankan, lalu berhenti.

**Data demo.** `SEED_DEMO_DATA` masih aktif — 3 NIP palsu ikut terhitung.
Kalau baseline ini akan dipakai sungguhan, matikan dan bersihkan lebih dulu.
Jangan menulis logika yang bergantung pada ada atau tidaknya data demo.

---

## 3. Peta tugas

Urutan ini bukan saran. T2 mengandaikan T1 ada; T4 mengandaikan T3 sudah
dijalankan pemilik dan hasilnya bersih; T5 adalah potongan terbesar dan hanya
aman sesudah T4.

| Tugas | Isi | Skema? | Titik tinjau |
|---|---|---|---|
| T0 | Commit pekerjaan Langkah 0 yang belum di-commit | — | |
| T1 | `nama-jabatan.ts` + test | — | |
| T2 | Migrasi 1a: `Jabatan`, `JabatanAlias`, kolom nullable | ya | |
| T3 | Skrip backfill + test | — | **ya** |
| T4 | Migrasi 1b: `FormasiJabatan.jabatanId` jadi wajib | ya | |
| T5 | 1c: ganti pembacaan, drop kolom lama | ya | **ya** |
| T6 | Impor jadi pengisian awal | — | |
| T7 | Katalog jabatan — route + UI | — | |
| T8 | Papan penempatan per satker | — | **ya** |
| T9 | Antrean "belum ditempatkan" | — | |
| T10 | `alasanBelumTerpetakan` + pohon unit kerja | — | |
| T11 | ADR dan dokumentasi | — | |

Di titik tinjau, **berhenti dan laporkan** sebelum lanjut.

---

## 4. Tugas satu per satu

Tiap tugas menyebut: berkas yang disentuh, apa yang dikerjakan, verifikasi yang
harus lulus, keadaan yang harus benar sesudahnya, dan jebakan yang sudah
diketahui.

### T0 — Commit pekerjaan Langkah 0

Sudah ada di working tree, tinggal dipisah jadi commit yang bisa dibaca.

**Berkas:**

```
scripts/import-abk.ts                       +1
scripts/import-pak.ts                       ±1
src/core/services/pegawai-change-log.ts     +6 −1
tests/pegawai-sync-contract.test.ts         ±6
tests/rencana-penugasan-realisasi.test.ts   ±1
prisma/seed-data/pegawai.json               ±18
prisma/seed-data/kepka-182-abk.json         +5 −22
tests/abk-import.test.ts                    +32 −3
```

**Tiga commit terpisah**, karena tiga sebab yang tidak berhubungan:

1. `fix(scripts): kembalikan path workbook ke docs/resources` — dua skrip.
2. `fix(sync): pakai executeRaw untuk advisory lock outbox` —
   `pegawai-change-log.ts` beserta dua berkas test stub-nya.
3. `chore(seed-data): pindahkan Intan dan Sonny ke BPS Provinsi` — roster,
   fixture, dan `tests/abk-import.test.ts`.

**Verifikasi:** `pnpm test` → 644 passed, 3 skipped, 0 failed;
`pnpm type-check` bersih; `pnpm lint` 0 errors / 156 warnings;
`pnpm test:sync:coverage` 22 passed, `pegawai-change-log.ts` 96.66% stmts.

**Jebakan:** `docs/resources/Daftar Pegawai_19 Mei 2026.xls` tercatat berubah 6
byte di ekor berkas (offset ~121454 dari 121856) — wilayah metadata kontainer
OLE, bukan data sel. Ada juga `~$Alokasi Pegawai Menurut ABK…xlsx`, berkas
kunci Excel. Kemungkinan besar workbook itu sedang terbuka di Excel. **Jangan
masukkan berkas `.xls` itu ke commit mana pun**; pulihkan dengan
`git checkout -- "docs/resources/Daftar Pegawai_19 Mei 2026.xls"` sesudah Excel
ditutup. Berkas `~$*` layak masuk `.gitignore`.

### T1 — `src/shared/utils/nama-jabatan.ts`

Modul murni, tanpa Prisma client. Bentuk fungsi dan aturan berurutannya ada di
design doc §4.2 — **ikuti urutan aturannya persis**, karena urutan itu yang
menentukan benar atau salah.

**Berkas:** `src/shared/utils/nama-jabatan.ts` (baru),
`tests/nama-jabatan.test.ts` (baru).

Belum menyentuh pemanggil mana pun. `parse-abk-workbook.ts`,
`import-pegawai.ts`, dan `import-build-plan.ts` **masih memakai tabel
masing-masing** sampai T6 — supaya T1 bisa di-commit tanpa mengubah perilaku
apa pun.

**Verifikasi:** 14 kasus di design doc §5.1 tabel pertama, semuanya lulus;
`pnpm type-check`; `pnpm lint`.

**Keadaan sesudahnya:** modul ada dan terbukti, belum dipakai siapa pun.
`pnpm test` tetap 644 passed + jumlah kasus baru.

**Jebakan:** `JENJANG_JABATAN` harus **persis sama** dengan `JenjangJabatan.nama`
di database, termasuk kapitalisasi. Kalau meleset, backfill T3 diam-diam
menghasilkan `jenjangJabatanId` `null` untuk seluruh fungsional dan tidak ada
yang gagal — kegagalan senyap yang mahal. Verifikasi dengan membaca
`prisma/seed-data/jenjang-jabatan.json` — sumber seed jenjang, dimuat
`prisma/seed.ts:1003` — bukan dari ingatan. Delapan nama di sana:
Ahli Pertama, Ahli Muda, Ahli Madya, Ahli Utama, Pemula, Terampil, Mahir,
Penyelia.

### T2 — Migrasi 1a: tambah katalog

**Berkas:** `prisma/schema.prisma`, satu folder migrasi baru.

Tambah `Jabatan` dan `JabatanAlias` sesuai design doc §4.1. Tambah
`FormasiJabatan.jabatanId` dan `Pegawai.jabatanId` — **keduanya nullable dulu**.
Kolom lama (`namaJabatan`, `jabatan`, `jenisJabatan`, `jenjangJabatanId`)
**tidak disentuh**.

**Verifikasi:** `pnpm db:generate`; `pnpm type-check`; `pnpm test` — seluruh
test lama harus hijau **tanpa satu pun diubah**. Kalau ada yang merah, berarti
migrasi ini mengubah perilaku, dan itu bertentangan dengan maksudnya.

**Keadaan sesudahnya:** kolom ada tapi seluruhnya `null`; aplikasi berjalan
persis seperti sebelumnya.

**Jebakan:** jangan sekalian menambah index atau constraint yang baru berguna
di T4 — biar tiap migrasi menyatakan satu maksud saja. Baca §2 soal `db push`
sebelum menjalankan `migrate dev`.

### T3 — Skrip backfill — **titik tinjau**

**Berkas:** `prisma/backfill-katalog-jabatan.ts` (baru),
`tests/backfill-katalog-jabatan.test.ts` (baru), entri baru di
`package.json` scripts.

Empat langkah beserta aturannya ada di design doc §4.3. Yang paling penting dan
paling mudah dilanggar: **yang tak teresolusi dibiarkan `null` dan dilaporkan;
jangan membuat `Jabatan` baru untuk menutupinya.**

**Verifikasi:** test idempotensi dan test "tak teresolusi tidak ditebak" lulus;
`pnpm type-check`; `pnpm lint`.

**Keadaan sesudahnya:** skrip ada dan terbukti, **belum dijalankan**.

**Berhenti di sini.** Laporkan ke pemilik: perintah yang perlu dijalankan, dan
perkiraan hasilnya berdasarkan data hari ini — 151 dari 193 pegawai teresolusi;
sisa 42 = 38 baris "Staf"/"Fungsional Umum" + 4 varian ejaan
(`Analis Pengelolaan Keuangan APBN Ahli Madya`/`Ahli Muda`,
`Pengelola Pengadaan Barang dan Jasa Ahli Muda`/`Ahli Pertama`). Untuk
`FormasiJabatan` harapannya **100% teresolusi**; kalau tidak, itu tanda katalog
belum lengkap dan harus diputuskan pemilik, bukan ditambal.

Keempat varian ejaan itu **tidak** dibereskan dengan aturan string tambahan —
itu jalan kembali ke pencocokan teks. Mereka jadi baris alias, dimasukkan lewat
UI di T7 oleh orang yang tahu itu jabatan yang sama.

### T4 — Migrasi 1b: `FormasiJabatan.jabatanId` jadi wajib

Hanya boleh sesudah pemilik menjalankan T3 dan melaporkan `FormasiJabatan`
teresolusi seluruhnya.

**Berkas:** `prisma/schema.prisma`, satu folder migrasi baru.

`Pegawai.jabatanId` **tetap nullable selamanya** — "Staf" memang tidak punya
padanan, dan memaksakannya akan mendorong orang mengarang.

**Verifikasi:** `pnpm db:generate`; `pnpm type-check`; `pnpm test`.

**Jebakan:** migrasi ini gagal di database mana pun yang backfill-nya belum
dijalankan. Sebutkan urutannya di pesan commit supaya orang lain tidak
menjalankan `migrate deploy` di lingkungan yang belum di-backfill.

### T5 — Ganti pembacaan, drop kolom lama — **titik tinjau, potongan terbesar**

**Ukuran terukur:** 44 berkas, 162 rujukan `namaJabatan`; 77 berkas menyentuh
`jenisJabatan` atau `jenjangJabatanId`.

```bash
grep -rln "namaJabatan" src prisma tests scripts | grep -v "^src/generated"
```

**Pecah jadi tiga commit** supaya bisa ditinjau:

1. **Domain + infrastructure** — `src/core/entities/FormasiJabatan.ts`,
   `src/core/repositories/{IFormasiJabatanRepository,IPetaJabatanRepository}.ts`,
   `src/core/use-cases/abk/*`, `src/core/use-cases/formasi-jabatan/*`,
   `src/core/use-cases/unit-kerja/*`, `src/infrastructure/database/repositories/*`,
   `src/shared/lib/kepemimpinan-unit.ts`,
   `src/shared/validations/formasi-jabatan.validation.ts`.
2. **Delivery** — `src/app/(dashboard)/perencanaan/**`,
   `src/app/(dashboard)/(kepegawaian)/unit-kerja/**`,
   `src/components/layout/global-search-config.ts`.
3. **Migrasi drop kolom** — `namaJabatan`, `jenisJabatan`, `jenjangJabatanId`
   di `FormasiJabatan`; `jabatan` → `jabatanSumber`, `jenisJabatan`,
   `jenjangJabatanId` di `Pegawai`.

**Verifikasi tiap commit:** `pnpm type-check` dan `pnpm test`. Sesudah commit 3,
tambahan: `pnpm test:sync:coverage` — `buildPegawaiSyncPayload` membaca
`jabatan`, `jenisJabatan`, dan `jenjangJabatanId`
(`src/core/services/pegawai-change-log.ts`), jadi **kontrak sync ikut berubah**.

**Ini keputusan kontrak, bukan refactor.** Payload sync yang dikirim ke
konsumen memuat ketiga field itu. Menggantinya berarti mengubah kontrak publik
`docs/SYNC-API.md`. Berhenti dan minta keputusan sebelum menulis: apakah
payload mempertahankan bentuk lama (diisi dari relasi `jabatan`) demi
kompatibilitas konsumen, atau ikut berubah dan versinya dinaikkan? Jangan
memutuskan sendiri.

**Jebakan lain:** `global-search-config.ts` menghasilkan kontrak deep link yang
dikunci `tests/global-search.test.ts`. Jangan mengubah bentuk tautannya.

### T6 — Impor jadi pengisian awal

**Berkas:** `src/core/use-cases/abk/import-build-plan.ts`,
`src/infrastructure/abk/parse-abk-workbook.ts`, `prisma/import-pegawai.ts`,
`tests/abk-import.test.ts`.

Detail di design doc §4.4. Tiga tabel ejaan yang sekarang tersebar digantikan
panggilan ke `nama-jabatan.ts` dari T1. Ekspor `deriveAbkJenjangName` dan
`deriveAbkJenisJabatan` **dipertahankan** sebagai pembungkus tipis supaya
pemanggil lain tidak putus.

**Verifikasi:** `pnpm test`; lalu **preview** impor ABK dengan workbook yang
sudah pernah diterapkan — `formasiUpdates` harus kosong dan tidak ada blocker
alias baru. Preview saja; jangan `apply`.

**Jebakan:** mengganti `endsWith` jadi `includes` mengubah
`desiredFormasi.jenjangJabatanId`, sehingga impor berikutnya bisa menghasilkan
`formasiUpdates` yang sebelumnya tidak ada. Kalau preview menunjukkan
`formasiUpdates` tidak kosong, **berhenti** — periksa satu per satu apakah tiap
perubahan memang koreksi, jangan diterima borongan.

### T7 — Katalog jabatan: route dan UI

**Berkas:** use case baru di `src/core/use-cases/jabatan/`, port + adapter
Prisma, `src/application/composition/jabatan.ts`, `src/app/api/v1/jabatan/**`,
`src/app/api/v1/jabatan/[id]/alias/**`, halaman di
`src/app/(dashboard)/perencanaan/jabatan/`, `tests/katalog-jabatan.test.ts`.

Urutan implementasi yang berlaku di repo ini: entity/port domain → test use
case → adapter Prisma + mapper → schema Zod → wiring composition → Route V2 →
UI. Jangan membalik urutannya.

Route mengikuti `guard → parse/validate → resolve/execute → unwrap → response
helper`. Tidak mengimpor `NextResponse`. Guard melempar error terketik; pola
`if (session instanceof NextResponse)` sudah tidak berlaku.

**Verifikasi:** 4 kasus di design doc §5.1; `pnpm type-check`; `pnpm lint`;
pemeriksaan manual — nonaktifkan jabatan yang masih dipakai formasi harus
**ditolak** dengan pesan yang menyebut satker pemakainya.

**Jebakan:** menonaktifkan jabatan bukan cascade dan bukan soft delete diam-diam.
Alias duplikat ditolak `@unique` dan dipetakan ke 409, bukan 500.

### T8 — Papan penempatan per satker — **titik tinjau**

**Berkas:** use case penempatan massal di `src/core/use-cases/penugasan/`,
route `src/app/api/v1/penugasan-jabatan/batch/`, halaman papan,
`tests/papan-penempatan.test.ts`.

Invariant ditegakkan **di use case**, bukan hanya di UI: pegawai dengan
penugasan aktif (`tglSelesai === null`) tidak bisa ditempatkan kedua kali;
kursi penuh menolak tambahan; satu baris gagal membatalkan seluruh batch.
`tglMulai` default dari `Pegawai.tmtJabatan`, bisa diubah per baris.

`buildRekomendasiPenugasan` (`src/core/use-cases/abk/RekomendasiPenugasan.ts`)
menyusut jadi tie-breaker; kandidat utama dari join `jabatanId`.

Untuk role `KEPALA` panggil `resolveUnitScopeForSession()`. `[]` adalah scope
kosong yang sah — tampilkan `scope-empty-state`, jangan pernah diubah jadi
query tak terbatas.

**Verifikasi:** 5 kasus di design doc §5.1; pemeriksaan manual termasuk membatalkan
di tengah batch dan memastikan tidak ada yang tersimpan separuh; keyboard-only
dan `prefers-reduced-motion`.

**Jebakan:** membuat `PenugasanJabatan` mengubah `existingAktual`
(`src/core/use-cases/abk/PetaJabatan.ts`), jadi selisih ABK ikut bergeser. Itu
memang maksudnya, tapi harus terlihat oleh pengguna sebelum menyimpan —
tampilkan dampaknya di ringkasan, jangan diam-diam.

Sesudah T8, **berhenti dan laporkan**. Ini potongan yang paling menentukan
apakah admin benar-benar bisa meninggalkan Excel.

### T9 — Antrean "belum ditempatkan"

**Berkas:** use case + halaman lintas satker.

Menampilkan siapa yang belum punya penugasan, sebabnya (dari T10 kalau sudah
ada, atau `jabatanId === null` kalau belum), dan tautan ke papan satkernya.

**Verifikasi:** `pnpm type-check`; `pnpm lint`; manual — sisa dari T3 muncul di
sini dan tautannya bekerja.

### T10 — `alasanBelumTerpetakan` dan pohon unit kerja

**Berkas:** `src/core/use-cases/abk/workforce-snapshot.ts`,
`src/core/use-cases/abk/PetaJabatan.ts`,
`src/core/repositories/IPetaJabatanRepository.ts`,
`src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts`,
`src/core/use-cases/unit-kerja/PohonUnitKerja.ts`,
`src/app/(dashboard)/(kepegawaian)/unit-kerja/pohon-unit-kerja-view.tsx`,
`tests/abk-workforce-snapshot.test.ts`, `tests/pohon-unit-kerja.test.ts`.

Bentuk tipe dan aturannya di design doc §4.6. **Jangan tambah nilai
`AbkWorkforceBucket` baru** — field opsional saja, supaya `RekapSelisih.ts`,
`ProyeksiPerencanaan.ts`, `ValidasiExisting.ts`, dan `rencana-overlay.ts` tetap
kompilasi tanpa disentuh.

**Verifikasi:** 5 + 2 kasus di design doc §5.2; manual — cacah di keterangan node
sama dengan jumlah anaknya.

**Jebakan:** halaman unit kerja tetap **baca-saja**. Tautan ke papan penempatan
boleh; aksi tulis tidak. Teksnya harus jujur: yang belum ada adalah
penugasannya, bukan jabatannya.

### T11 — ADR dan dokumentasi

**Berkas:** `docs/decisions/<tanggal>-katalog-jabatan-kanonis.md` (baru — folder
ini yang dipakai repo, **bukan** `docs/adr/`), `docs/modules/perencanaan-abk.md`,
`docs/README.md`, bagian model data di `CLAUDE.md`.

Empat butir yang dikunci ada di design doc §8. Kalau T5 mengubah kontrak sync,
`docs/SYNC-API.md` ikut diperbarui dan perubahannya disebut di ADR.

---

## 5. Verifikasi menyeluruh di akhir

```bash
pnpm db:generate
pnpm test
pnpm type-check
pnpm lint
pnpm test:sync:coverage
pnpm test:sync:concurrency      # butuh menara_test — lihat catatan di bawah
```

Pembanding baseline (`main` `4e65a52`, sesudah T0):

```
pnpm test                → 644 passed | 3 skipped | 0 failed
pnpm type-check          → bersih
pnpm lint                → 0 errors, 156 warnings in 26 files
pnpm test:sync:coverage  → 22 passed; pegawai-change-log.ts 96.66% stmts / 83.33% branch
```

156 warning itu sudah ada sebelum plan ini, seluruhnya di berkas `.mjs` di luar
`src/`. Bukan regresi, dan **bukan** untuk dibereskan sekalian.

`pnpm test:sync:concurrency` **skip** tanpa database `menara_test`. Karena
§1.2 menunjukkan justru jalur itu yang bisa rusak tanpa ketahuan, siapkan
`menara_test` di localhost sebelum menyelesaikan T5 — nama databasenya harus
persis `menara_test`, di localhost atau 127.0.0.1, bukan database development
bersama.

Pemeriksaan manual lengkap ada di design doc §6.3, delapan butir.

---

## 6. Kapan berhenti dan minta keputusan

Berhenti — jangan menebak, jangan menambal — bila:

1. Backfill T3 meninggalkan `FormasiJabatan` yang tidak teresolusi.
2. Preview impor ABK di T6 menghasilkan `formasiUpdates` yang tidak kosong.
3. T5 menyentuh bentuk payload sync (`buildPegawaiSyncPayload`) — itu kontrak
   publik, keputusan pemilik.
4. Cacah ringkasan `/perencanaan/peta-jabatan` bergeser sesudah migrasi.
   Migrasi ini mengubah cara menyimpan nama, bukan siapa mengisi kursi apa.
5. Test lama merah karena penurunan jenis/jenjang berubah. Itu sinyal risiko,
   bukan test yang perlu dilonggarkan.
6. Sebuah migrasi gagal 42P07 — baca §2 sebelum menyentuh `migrate resolve`.

---

## 7. Di luar lingkup

Sama dengan design doc §7, ditegaskan ulang yang paling mudah dilanggar:

- Agent tidak menjalankan `migrate dev`, `db push`, seed, backfill, atau
  `--apply` ke database mana pun selain `menara_test`.
- Tidak membuat `PenugasanJabatan` otomatis dari teks jabatan pegawai.
- Tidak menambah nilai `AbkWorkforceBucket` baru.
- Tidak membereskan 156 lint warning `.mjs`.
- Tidak menyentuh `proxy.ts`, guard route, scope API client, validasi upload,
  atau masking PII. Melemahkannya supaya test lewat dilarang.
- Tidak membawa perubahan working tree milik orang lain (§2) ke commit mana pun,
  termasuk `docs/resources/*.xls` yang berubah karena Excel.
- Tidak commit, push, atau merge tanpa permintaan.

---

## 8. Definition of Done

- Seluruh tugas T0–T11 selesai, atau yang tidak dikerjakan disebut eksplisit
  beserta alasannya.
- Tiap titik tinjau (T3, T5, T8) benar-benar dilaporkan sebelum dilewati.
- Boundary input, authorization actor, object-level scope termasuk
  `resolveUnitScopeForSession()` dan `[]` sebagai scope kosong yang sah, typed
  error, transaksi, dan data sensitif ditangani sesuai risiko.
- Test baru mencakup happy path, input invalid, dan edge case; target ≥80%
  untuk kode baru/berubah dinilai; gate sync 80% tetap hijau.
- `pnpm test`, `pnpm type-check`, `pnpm lint` dibandingkan dengan baseline §5,
  dan tiap skip dijelaskan.
- Diff bebas whitespace error, secret, PII, generated noise, dan perubahan
  milik orang lain.
- ADR dan dokumentasi T11 diperbarui; perubahan kontrak sync, kalau ada,
  tercatat di `docs/SYNC-API.md`.
- Laporan akhir menyebut berkas yang berubah dan bukti verifikasi aktual —
  perintah yang benar-benar dijalankan beserta hasilnya.
