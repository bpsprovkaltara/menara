# Testing

Fakta testing Menara. Aturan universal (DB disposable, akun seragam, browser
headless) ada di `TESTING.md` workspace dan tidak disalin di sini.

## Lane dan perintah

Lane Menara: server-bun, e2e, docker (`TESTING.md` §2a). Kode server dites
di Bun dengan `bun test` (pengecualian Menara dari ADR workspace 0001, lihat
ADR 0003); Playwright berjalan di Node 24 (`.node-version`).

| Tier | Perintah | Isi |
|---|---|---|
| Cepat, tanpa service | `bun run check` | lint + typecheck + `test:unit` |
| Unit | `bun run test:unit` | lane `unit` (`scripts/test.ts`): semua `tests/**/*.test.ts` kecuali `*.integration.test.ts`, `bun test --isolate`; tanpa DB/Redis/jaringan |
| Integrasi | `bun run test:integration` | lane `integration`: `tests/**/*.integration.test.ts` terhadap DB uji worktree, termasuk konkurensi outbox sync |
| Keduanya | `bun run test` | unit + integrasi |
| Gate CI | `bun run test:coverage` | unit + integrasi dengan threshold coverage (`scripts/coverage-gate.ts`) |
| E2E | `bun run test:e2e` | Playwright, smoke matriks peran + axe (`E2E_SKIP_BUILD=1` memakai `.next` yang ada) |

- Test yang memakai `safeTestDatabaseUrl()` wajib bernama
  `*.integration.test.ts`; di lane `unit` helper itu melempar error, jadi
  salah tempat gagal, bukan skip diam-diam.
- Lane `integration` tanpa `TEST_DATABASE_URL` gagal di `scripts/test.ts`.
  `bun run check` tidak butuh DB.
- Parser roster, ABK, matcher, buffer, dan kontrak PAK memakai workbook
  sintetis ter-commit di `tests/fixtures/`; tidak memerlukan berkas private
  atau melewati sembilan kasus lama melalui `skipIf`.

## Runner `bun test` (ADR workspace 0003)

Aturan yang dibayar dengan sakit saat migrasi dari Vitest:

- **Selalu lewat `scripts/test.ts`** (atau `bun run test*`). Pembungkus itu
  memasang `--isolate` (tanpa itu `mock.module` bocor antar berkas), membatasi
  waktu run dari luar (`MENARA_TEST_TIMEOUT_MS`, bawaan 10 menit; mode gagal
  `bun test` adalah hang tanpa error), dan membuat/menghapus DB uji lane
  integrasi. `bun test` polos jangan dipakai di CI.
- **Factory `vi.mock` tidak boleh async yang memanggil `await import(...)`**:
  berkas hang selamanya. Pakai factory sinkron dengan `import` statis di atas.
- **Jangan impor statis modul yang juga di-`vi.mock`**; impor dinamis setelah
  mock terpasang (pola `abk-name-mapping.integration.test.ts`). Impor statis
  membuat rute yang dimuat belakangan memakai instance asli.
- **`vi.doMock` / `vi.resetModules` / `importOriginal` / `inject` tidak ada.**
  Daftarkan mock sekali per berkas; muat ulang modul dengan query
  (`import("../x.ts?run=2")`); tangkap versi asli dengan `await import` sebelum
  `vi.mock`; kirim konfigurasi lewat env (`MENARA_TEST_PROJECT`,
  `MENARA_TEST_DATABASE_URL`).
- Padanan Vitest yang hilang ada di `tests/helpers/bun-compat.ts` (`hoisted`,
  `stubEnv`, `unstubAllEnvs`, `describeRunIf`, `itRunIf`, `poll`); tanggal
  tetap lewat `setSystemTime` dari `bun:test`.
- `expect(...).rejects` butuh Promise sungguhan: bungkus hasil Prisma
  (`$executeRawUnsafe`, PrismaPromise lazy) dengan `Promise.resolve(...)`.
- ESLint: `@vitest/eslint-plugin` tetap dipakai sebagai linter saja dan diberi
  `settings.vitest.vitestImports: ["bun:test"]`; tanpa itu `it.only`, test tanpa
  assertion, dan judul kembar lolos tanpa suara.

## Coverage

Gate: **lines dan functions saja** (`scripts/coverage-gate.ts`). `bun test
--coverage` tidak melaporkan branches maupun statements, dan hanya memberi total
fungsi per berkas (FNF/FNH), bukan per fungsi.

Cara hitung: unit dan integrasi dijalankan terpisah dengan lcov; lines
dijumlahkan antar lane, functions memakai nilai terbesar per berkas (batas bawah
gabungan sebenarnya). Bun tidak melaporkan berkas yang tidak pernah di-import,
jadi `scripts/coverage-impor-semua.test.ts` memuat semua berkas dalam cakupan
hanya untuk mencatat daftar barisnya; hit dari run itu tidak dipakai. Berkas yang
gagal dimuat di luar Next (`src/app/layout.tsx`, impor `next/font`) tidak
terhitung dan dicetak oleh gate.

### Rebaseline Bun 1.4.5 (2026-12-05)

Bun 1.4.5 menghitung lcov berbeda dari 1.3.14 untuk kode dan test yang sama
(mis. `coverage-impor-semua` saja: `src/application/composition/` 402/646 baris
di 1.3.14, 265/679 di 1.4.5). Pengukuran 1.4.5: global lines 72,59% (26595/36637),
functions 71,77% (1459/2033). Hanya tiga floor yang jatuh di bawah terukur dan
diturunkan ke sekitar 0,5 di bawahnya; floor lain tetap:

| Area | Metrik | Terukur 1.4.5 | Floor lama -> baru |
|---|---|---|---|
| `src/core/use-cases/` | functions | 73,27% (307/419) | 73,5 -> 72,5 |
| `src/shared/` | functions | 92,00% (92/100) | 94,5 -> 91,5 |
| `src/application/composition/` | lines | 35,20% (239/679) | 50 -> 34,5 |

Pengukuran 2026-11-11 (705 berkas dalam cakupan, `bun test`):

| Metrik | Terukur (covered/total) | Threshold (`scripts/coverage-thresholds.json`) |
|---|---|---|
| lines | 54,30% (24932/45915) | 53,5 |
| functions | 55,31% (1209/2186) | 54,5 |

Berkas gate sync (`pegawai-change-log.ts`, route `changes`/`snapshot`): 97,22% /
84,48% / 90,91% lines, floor 80 lines dan functions.

### Step 2 of #36: functions to 80 (2026-12-13)

New test: `tests/composition-resolvers.test.ts` calls every `resolve*` export in
`src/application/composition/` and asserts that it returns the class its name
promises (the few resolvers whose name differs from the class are listed
explicitly). The resolvers build use-case classes, so use-case constructors are
covered too. No other tests changed. Measured with a local full
`bun run test:coverage` (Bun 1.4.4); CI on the PR confirms with Bun 1.4.5.

| Metric | Before (CI, `bfc3366`) | After | New floor |
|---|---|---|---|
| global lines | 71.96% (28169/39143) | 73.33% (28702/39143) | 72.8 |
| global functions | 72.17% (1551/2149) | 83.34% (1791/2149) | 82.8 |
| `src/application/composition/` lines | 35.32% (249/705) | 97.30% (686/705) | 96.5 |
| `src/application/composition/` functions | 4.17% (8/192) | 100.00% (192/192) | 99.5 |
| `src/core/use-cases/` lines | 88.41% (6834/7730) | 89.65% (6930/7730) | 89 |
| `src/core/use-cases/` functions | 74.49% (327/439) | 87.24% (383/439) | 86.5 |

Remaining functions below 100%: `src/core/entities/` 73.24% (219/299) and
`src/app/(dashboard)/` 45.90% (140/305). Other area and file floors are unchanged.

### Global floor ratchet (2026-12-13)

Step 1 of issue #36. The global lines floor (64.5) sat about 7.5 points below
what CI measures, so it protected nothing. No tests were added; the floors only
move up to the CI measurement (Bun 1.4.5, `main` at `bfc3366`, CI run
48973072346, step `Tests with coverage gate`), minus about 0.5.

| Metric | Measured (covered/total) | Old floor | New floor |
|---|---|---|---|
| lines | 71.96% (28169/39143) | 64.5 | 71.5 |
| functions | 72.17% (1551/2149) | 71 | 71.5 |

Area and file floors are unchanged. Several still sit more than 1 point below
their measured value (for example `src/core/entities/` lines 52.5 vs 78.75 and
`src/infrastructure/database/` lines 86.5 vs 99.59); tightening them is left to
a later step.

### Tahap 4 (2026-11-12): integration test sisa repo Prisma

Test baru: 24 repo Prisma lagi (19 berkas `tests/repo-*.integration.test.ts`,
termasuk tiga repo pilot) diuji langsung lewat `new PrismaX(prisma)`. Integration
358 test (52 berkas), unit tidak berubah (2090 test, 168 berkas).

| Metrik | Terukur (covered/total) | Threshold global |
|---|---|---|
| lines | 64,94% (29840/45950) | 64,5 |
| functions | 71,82% (1570/2186) | 71 |

Area `src/infrastructure/database/`: lines 70,97% -> 87,35% (5503/6300), floor
86,5; functions 100% (397/397), floor 99,5. Area lain tidak berubah. Repo yang
masih punya celah >= 15 baris (mis. `PrismaUsulanKpStore`, `PrismaTiketStore`,
`PrismaPerencanaanPageQuery`) belum dikerjakan.

### Tahap 3 (2026-11-12): integration test repo Prisma + route/use case

Test baru: 22 repo di `src/infrastructure/database/repositories/` diuji langsung
(`new PrismaX(prisma)`, tanpa route atau mock) di lane integration lewat
`tests/repo-*.integration.test.ts` dan `tests/helpers/repo-db.ts`; ditambah
`tests/crud-routes-2.test.ts` dan lima test use case di lane unit. Unit 2090 test
(168 berkas), integration 271 test (33 berkas).

| Metrik | Terukur (covered/total) | Threshold global |
|---|---|---|
| lines | 62,62% (28776/45950) | 62 |
| functions | 66,65% (1457/2186) | 66 |

Floor per area (`areas` di `scripts/coverage-thresholds.json`, awalan path;
dipasang sekitar 0,5 poin di bawah terukur). Tahap 2 = baseline sebelum tahap ini:

| Area | lines terukur (tahap 2 -> 3) | floor lines | functions terukur | floor functions |
|---|---|---|---|---|
| `src/infrastructure/database/` | 30,9% -> 70,97% (4471/6300) | 70 | 75,06% | 74,5 |
| `src/app/api/` | 58,9% -> 88,41% (2671/3021) | 87,5 | 97,99% | 97 |
| `src/core/use-cases/` | 79,1% -> 81,56% (7689/9427) | 81 | 74,37% | 73,5 |
| `src/core/services/` | 95,20% (377/396) | 94,5 | 100% | 99 |
| `src/core/entities/` | 53,35% (517/969) | 52,5 | 71,02% | 70,5 |
| `src/infrastructure/pak/` | 87,31% (764/875) | 86,5 | 100% | 99 |
| `src/infrastructure/abk/` | 93,44% (413/442) | 92,5 | 100% | 99 |
| `src/shared/` | 91,54% (1710/1868) | 91 | 95,12% | 94,5 |
| `src/application/composition/` | 50,56% (360/712) | 50 | 3,54% (7/198) | 3 |
| `src/app/(dashboard)/` | 45,35% (8238/18165) | 44,5 | 46,38% | 45,5 |

Langit-langit: 92 berkas `"use client"` (11.521 baris) baru 1.398 baris
tercakup. Bila semua kode non-client 100% tercakup, global baru sekitar 78%,
jadi 80% memerlukan test client component (DOM harness) atau perubahan
definisi; itu keputusan terpisah, bukan bagian tahap ini. Sisa celah non-client
terbesar: repo Prisma di luar 22 repo tahap ini (sekitar 1.800 baris), entity
(`core/entities`), `application/composition` (functions 3,5%: thunk resolver
tidak pernah dipanggil karena route test mem-mock-nya), dan `infrastructure/auth`.

Bukti negatif area: floor lines `src/infrastructure/database/` dinaikkan
sementara ke 80, `bun run test:coverage` keluar 1 dengan
`src/infrastructure/database/ lines: 70.97% < 80%`; dipulihkan ke 70.

Angka di atas **tidak sebanding** dengan riwayat Vitest/istanbul di bawah:
penyebut "baris" berbeda (Bun menghitung baris fisik berkode, istanbul baris
statement). Pengukuran di bawah dibiarkan sebagai riwayat.

### Riwayat (Vitest/istanbul, sebelum ADR 0003)

Provider istanbul (V8 butuh `node:inspector`, tidak ada di Bun). Metrik
yang di-gate: lines, functions, branches, statements.

Cakupan sumber pengukuran 2026-11-09: `include` `src/**` dan `proxy.ts`;
`exclude` `src/generated/**` (client Prisma), `src/**/*.d.ts`, dan salinan
registry DS yang sudah dikecualikan sejak 2026-11-06:
`src/presentation/components/ui/**`, `src/presentation/components/patterns/**`,
`src/presentation/hooks/use-toast.ts`,
`src/presentation/hooks/use-persisted-collapsed.ts`, dan
`src/presentation/lib/utils.ts`. Ada 697 berkas sumber dalam scope:
638 berkas dengan counter Istanbul, termasuk 398 berkas tanpa lines yang
tercakup test; 59 berkas lainnya hanya tipe atau re-export setelah
transpilasi TypeScript. Tidak ada kode executable dalam scope yang hilang
dari laporan.

| Metrik | Baseline (covered/total) | Threshold | Diukur | Tindak lanjut |
|---|---|---|---|---|
| lines | 41,65% (4261/10229) | 41 | 2026-11-09 | menuju 80%, issue tindak lanjut |
| functions | 32,16% (1263/3927) | 32 | 2026-11-09 | menuju 80%, issue tindak lanjut |
| branches | 37,64% (2841/7547) | 37 | 2026-11-09 | menuju 80%, issue tindak lanjut |
| statements | 41,26% (4609/11170) | 41 | 2026-11-09 | menuju 80%, issue tindak lanjut |

Kenaikan bertahap menuju 80% (issue #36), diukur 2026-11-11 dengan `include`
dan `exclude` yang sama (penyebut lines 10.333 pada tahap 1, 10.337 pada tahap 2):

| Metrik | Terukur (covered/total) | Threshold | Tahap |
|---|---|---|---|
| lines | 49,65% (5131/10333) | 49 | 1 |
| functions | 41,89% (1670/3986) | 41 | 1 |
| branches | 42,64% (3258/7640) | 42 | 1 |
| statements | 49,12% (5559/11316) | 48 | 1 |
| lines | 59,17% (6117/10337) | 58 | 2 |
| functions | 50,22% (2003/3988) | 49 | 2 |
| branches | 58,02% (4436/7645) | 57 | 2 |
| statements | 58,52% (6625/11320) | 58 | 2 |

Tahap 1 menambah test route CRUD, kontrak entity datar, use case akun pegawai,
`RingkasanStatistikSDM`, dan `proxy.ts`. Tahap 2 merender setiap `page.tsx`
Server Component di `src/app/(dashboard)/**` (46 halaman) lewat
`renderToStaticMarkup` (helper `tests/helpers/render-page.ts`, tanpa dependensi
baru) dengan resolver composition dan guard di-mock: guard peran, scope KEPALA
kosong, parsing query, 404, dan cabang tampil. Komponen klien di-mock dengan stub.

Sisa celah menuju 80% (lines, 4.220 dari 10.337): 1.488 lines di
`src/app/(dashboard)/**` yang hampir semuanya komponen klien (form, drawer,
tombol aksi; butuh harness DOM yang belum dipilih) dan sekitar 2.730 lines di
luar dashboard. Halaman saja tidak cukup: tanpa harness DOM, 80% mensyaratkan
sekitar 79% dari kode non-dashboard yang kini belum tercakup.

Baseline historis 2026-11-03 memakai `include` yang sama tetapi `exclude`
hanya client Prisma dan `*.d.ts`; penyebutnya berbeda dari pengukuran kini,
sehingga selisih persentase bukan bukti kenaikan cakupan test. Ketiga run
historis identik; angkanya disimpan sebagai riwayat:

| Metrik | Baseline | Threshold | Diukur | Tindak lanjut |
|---|---|---|---|---|
| lines | 41,30% | 41 | 2026-11-03 | menuju 80%, issue tindak lanjut |
| functions | 31,85% | 31 | 2026-11-03 | menuju 80%, issue tindak lanjut |
| branches | 37,21% | 37 | 2026-11-03 | menuju 80%, issue tindak lanjut |
| statements | 40,92% | 40 | 2026-11-03 | menuju 80%, issue tindak lanjut |

- Dua run lengkap `bun run test:coverage` pada 2026-11-09 menghasilkan
  covered/total dan persentase identik untuk keempat metrik. Seluruh suite
  dipertahankan: 137 berkas lulus, 1 skipped; 1320 test lulus, 9 skipped.
  Untuk mengukur ulang dari clone sendiri, jalankan perintah itu; output
  default ada di `coverage/coverage-summary.json` (ringkasan) dan
  `coverage/coverage-final.json` (counter Istanbul). Direktori laporan dapat
  diganti lewat `--coverage.reportsDirectory=<direktori-bukti>`; kedua berkas
  berada langsung di direktori yang dipilih. Log dan artefak sesi disertakan
  pada handoff/review pekerjaan, bukan menjadi dependensi dokumentasi repo.
- Kenaikan terukur mempromosikan ambang ke floor persentase, paling tinggi
  80, lewat suntingan yang ditinjau. Job CI `test:coverage` menolak laporan
  di bawah ambang yang sudah di-commit dan tidak mengubah angka itu.
  Artefak `coverage-summary` menyimpan `coverage/coverage-summary.json`
  (ditulis `scripts/coverage-gate.ts`, hanya lines/functions) dari run yang lulus; berkas yang hilang membuat
  langkah upload gagal (`if-no-files-found: error`). Threshold tidak boleh
  turun, termasuk saat penyebut atau provider berubah (`TESTING.md`
  workspace §5a).
- Bukti negatif (era Vitest): override CLI `--coverage.thresholds.lines=100`. Sejak
  ADR 0003 tidak ada override CLI; naikkan sementara floor di
  `scripts/coverage-thresholds.json` (mis. lines 60) lalu pulihkan: proses
  keluar 1 dengan `lines (global): … < 60%`.
  Setelah promosi threshold, `bun run check` dan `bun run test:coverage`
  lulus; hasil pengukuran tetap sama. Run CI yang lulus menyediakan ringkasan
  melalui artefak `coverage-summary`; keberadaan konfigurasi upload bukan
  bukti bahwa upload untuk perubahan yang belum di-merge sudah dijalankan.
- Gate sync 80% (lines/functions/branches/statements) tetap berlaku khusus
  `src/core/services/pegawai-change-log.ts` dan
  `src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`, kini dihitung
  dari seluruh suite, bukan hanya test sync.
- Gate 80% lines/functions juga berlaku untuk berkas konsumen sinkronisasi tim
  Kinara (#85; daftar di `files` pada `scripts/coverage-thresholds.json`:
  `tim-sync/*`, `PrismaKinaraTimSyncStore`, `KinaraTimHttpClient`, `kinara/config`,
  `kinara-tim-sync.validation`, route `/api/v1/sinkronisasi-tim`). Catatan ukur:
  Bun menghitung baris dalam template literal SQL multi-baris sebagai baris tak
  tercapai, jadi SQL mentah di store ditulis satu baris per pernyataan.
  `tests/kinara-tim-penjaga.test.ts` gagal bila ada penulis salinan baca
  (`kinara_tim_*`) selain `PrismaKinaraTimSyncStore`.

## Aturan lint test

`eslint.config.mjs` (blok `test/*`) menegakkan `TESTING.md` §5b sebagai
error: `@vitest/eslint-plugin` di `tests/` (linter saja; `vitestImports: ["bun:test"]`), `eslint-plugin-playwright` di
`e2e/`, dan `require-description` dari
`@eslint-community/eslint-plugin-eslint-comments` di keduanya. `node:assert`
dan helper `expectCode` dihitung sebagai assertion; `expect(nilai, pesan)`
diizinkan.

Blok `test/reference-import-fixture` menolak impor/re-export value dari
`@playwright/test` pada `e2e/import-ui-cutover.spec.ts` dan
`e2e/pemetaan-abk.spec.ts`, termasuk alias dan namespace. Gunakan `test` dan
`expect` dari `./import-journey`; impor type Playwright tetap diizinkan.
Ketika menambah spec reference-only, daftarkan juga pada blok lint ini dan
pemilihan spec di `playwright.config.ts`.

## Basis data test

- Isi `TEST_DATABASE_URL` di `.env.test` (salin dari `.env.test.example`):
  URL server PostgreSQL 16 lokal beserta user, tanpa nama DB. Worktree tanpa
  `.env.test` sendiri memakai milik checkout utama. CI mengisi variabel yang
  sama di workflow.
- `scripts/test.ts` (lane integration) memakai `tests/helpers/database-uji.ts`
  dan `menara-test-db.ts`:
  1. slug = `main` untuk checkout utama, nama folder worktree (snake_case)
     untuk worktree lain; `TEST_DB_SLUG` menimpanya;
  2. nama di luar `^[a-z0-9_]+_test$` ditolak sebelum query pertama;
  3. templat `menara_<slug>_tmpl_test` dimigrasikan (`prisma migrate deploy`)
     hanya bila hash `prisma/migrations` berubah;
  4. DB `menara_<slug>_<run-id>_test` dibuat dari templat setiap run;
     run-id acak membedakan run bersamaan pada worktree yang sama;
  5. advisory lock PostgreSQL melindungi pembuatan dan kloning templat;
     teardown menghapus hanya DB milik run tersebut.
- Slug panjang dipendekkan dengan hash agar nama tetap unik dan muat dalam
  batas identifier PostgreSQL. Run yang terhenti paksa dapat meninggalkan DB
  uji untuk pemeriksaan manual. Tanpa `TEST_DATABASE_URL`, integrasi gagal.
- `DATABASE_URL` aplikasi tidak pernah dipakai test. GC workspace melewati DB
  dengan run-id karena tidak dapat memastikan apakah run masih aktif; jangan
  menganggap DB tersebut yatim hanya dari namanya.

## Migrasi terisi

`prisma migrate deploy` yang hanya lolos di database kosong tidak membuktikan migrasi aman. Uji di `tests/migrasi-terisi.integration.test.ts` membangun skema rilis sebelumnya dari `prisma/migrations` tanpa migrasi terakhir, mengisi tiket sintetis (dua unit, relasi pegawai dan entri, null, judul ganda), lalu menjalankan `prisma migrate deploy` pada folder migrasi sungguhan.

Pemulihan uji adalah restore disposable: `CREATE DATABASE ... TEMPLATE` dari snapshot sebelum naik, lalu DB yang sudah naik dibuang. Tulisan sesudah snapshot tidak kembali. Menjatuhkan kolom baru bukan pemulihan data. Prisma tidak punya migrasi down otomatis; uji ini tidak menambahkannya.

Isi SQL yang berubah mengubah `hashMigrasi`, sehingga templat dibangun ulang. Identitas skema akhir saja tidak cukup. `PRISMA_MIGRATIONS_PATH` hanya dipakai uji ini; produksi tidak mengisinya. Jangan jalankan migrasi produksi dari suite.

## Perjalanan pegawai

Hasil bisnis yang dipilih: kepala merekomendasikan pegawai di unitnya untuk mutasi. `POST /api/v1/rekomendasi` menyimpan baris `rekomendasi_kepala`. Endpoint ini sudah ada; uji tidak menambah endpoint.

`tests/perjalanan-pegawai.integration.test.ts` memanggil handler HTTP itu pada DB uji. Hanya `auth()` yang diganti agar sesi tidak memakai cookie NextAuth. Guard, use case, dan Prisma berjalan sungguhan, dan peran dibaca ulang dari baris user. Tanpa sesi balasannya 401. Peran `PEGAWAI` balasannya 403, tanpa baris baru. `GET` dengan id pegawai unit lain mengembalikan daftar kosong dan tidak memuat catatan unit itu. `POST` dengan `pegawaiId` unit lain dan `DELETE` dengan id rekomendasi unit lain ditolak dan tidak mengubah baris yang sudah ada. `POST` dengan `pegawaiId` yang bukan UUID membalas 400.

Minimum workspace tetap smoke matriks peran plus axe (`TESTING.md` §5 dan §7, `e2e/matriks-peran.spec.ts`, `e2e/aksesibilitas.ts`): login, halaman utama, dan satu halaman peran lain yang ditolak. Smoke itu tidak dihitung sebagai perjalanan ini atau sebagai penolakan di batas HTTP.

Catatan sebelumnya menyebut tiga mutation witness pada `upsertDenganAudit` dan pemeriksaan scope upsert/hapus. Bukti merah aslinya belum ditemukan pada pemeriksaan ini, sehingga ketiga witness belum dikonfirmasi. Kelulusan tes perjalanan saat ini tidak membuktikan mutation witness tersebut.

## Akun uji

Sumber tunggal: `prisma/akun-uji.ts`. Sandi semua akun `Test1234!`. Seed dev
(`bun run db:seed`, data demo aktif) menanamnya secara idempoten dan menolak
berjalan bila `NODE_ENV=production`, host DB bukan localhost, atau nama DB
bukan `menara`, `*_dev`, `*_test`. Seed produksi tetap bisa bootstrap admin dengan `SEED_DEMO_DATA=false`.

| Email | Peran | Pegawai/unit | Untuk |
|---|---|---|---|
| `superadmin@test.local` | SUPER_ADMIN | — | aksi superadmin-only |
| `admin@test.local` | ADMIN | — | HR read/write |
| `kepala@test.local` | KEPALA | kepala provinsi demo | scope KEPALA tidak kosong |
| `pegawai@test.local` | PEGAWAI | statistisi demo, provinsi | area `/saya` |
| `pegawai2@test.local` | PEGAWAI | pranata demo, Malinau | isolasi data antarunit |
| `nonaktif@test.local` | PEGAWAI, nonaktif | — | login harus gagal |
| `tanpaunit@test.local` | PEGAWAI | tanpa pegawai | penolakan tanpa unit |

Bootstrap `admin@menara.dev` / `Admin123!` tetap ada untuk kompatibilitas
setup lama; akun `pegawai@menara.dev` tidak lagi dibuat dan tautan
pegawainya dipindahkan ke `pegawai@test.local`.

Akun di tabel itu dipakai bersama hanya oleh tes yang tidak mengubah state,
yaitu matriks peran. Tes yang mengubah state memanggil `akunWorker(akun, { runId, worker })`:
email `lokal+<run-id>-<worker>@test.local`, id turunan, peran yang sama, tanpa
pegawai demo, sandi yang sama. Dua worker boleh bermutasi bersamaan. Tiap tes
mengembalikan data yang ia ubah; suffix worker saja tidak menggantikan reset.
Suffix yang sama adalah satu identitas, dan perpindahan terakhir menimpa yang
sebelumnya. Templat migrasi tetap sumber bersama yang dikunci advisory lock.
E2E menanam worker `a` dan `b` dari akun admin untuk `e2e/isolasi-worker.spec.ts`.

## E2E

- Pasang browser sekali: `bunx playwright install chromium`.
- `bun run test:e2e` berjalan lewat `scripts/browser-slot.sh`, yang mengambil
  satu browser slot mesin (`TESTING.md` §5e) dan langsung menjalankan perintah
  bila `CI` terpasang. Slot yang sedang dipakai membuat perintah menunggu,
  lalu keluar dengan kode 75 tanpa menyalakan browser. Di lokal,
  `with-browser-slot` harus ada di `PATH` (`python3 ../../setup/machine-sync.py
  apply --only local-bin-links`). Sub-agent tidak menjalankan lane ini; gate
  menjalankannya sekali.
- Worker lokal diambil dari `PW_WORKERS` (anggaran mesin, default 2) dan run
  dibatasi `globalTimeout` 45 menit. Lane referensi (`E2E_REFERENCE_ONLY=1`)
  tetap 1 worker.
- `playwright.config.ts` memilih port bebas, lalu webServer
  (`reuseExistingServer: false`) menjalankan `e2e/siapkan-db.ts` (DB
  `menara_<slug>_e2e_<run-id>_test` dari templat worktree, lalu `db:seed` dengan data
  demo dan akun uji), `bun run build`, dan `next start`. Secret auth dibuat
  acak per run.
- Project `setup` (`e2e/auth.setup.ts`) login UI sekali per akun aktif dan
  menyimpan `storageState` di `e2e/.auth/<run-id>/`. Email worker memakai
  `+`, dan nama berkasnya mengganti `+` dengan `_` supaya tidak menimpa akun
  bersama. Teardown
  membersihkan storage state dan DB milik run ini, termasuk jika test gagal.
- `e2e/matriks-peran.spec.ts`: tiap akun membuka halaman utamanya lalu
  di-redirect `requirePageRole` saat membuka halaman peran lain; akun
  `nonaktif` tidak bisa masuk.
- Chromium headless; trace, screenshot, dan video hanya disimpan saat gagal
  di `test-results/<run-id>/`. Job CI `e2e` mengunggahnya sebagai artefak
  `e2e-trace`. Dua run paralel perlu menggunakan build `.next` yang sudah
  tersedia (`E2E_SKIP_BUILD=1`); build paralel pada direktori yang sama belum
  terisolasi.
- Halaman utama tiap peran dipindai axe (`e2e/aksesibilitas.ts`, tag WCAG
  2.0/2.1/2.2 A dan AA); pelanggaran serious/critical menggagalkan test.
  Aturan `color-contrast`, `aria-valid-attr-value`, dan `aria-prohibited-attr`
  dimatikan sementara karena pelanggarannya berasal dari design-system
  (bpsprovkaltara/design-system#28, #29, #30). Hapus dari `ATURAN_DIMATIKAN`
  saat issue-nya selesai.
- Di CI (`CI` terisi) `forbidOnly` dan `failOnFlakyTests` aktif dengan retry 1
  hanya untuk trace: test yang lulus setelah retry tetap gagal. Lokal retry 0.
- Before reading the DB after a UI action, wait for a UI state that only the
  finished action produces. A `toHaveURL` for the page the test is already on
  passes at once: `isolasi-worker.spec.ts` waits for the new profile button to
  become disabled before checking `active_role`.
- `E2E_BASE_URL` mengganti webServer lokal dengan server luar (mis. image
  produksi di CI); tanpa webServer dan tanpa DB lokal. Akun uji harus sudah
  di-seed di server itu.

## Profil lane

Menara adalah app Next.js full stack (`TESTING.md` §9). Bobot utama test ada
di tier unit dan integration, lewat route handler dan server action terhadap
Postgres uji. Lane browser hanya untuk smoke matriks peran dengan axe, form
login, dan beberapa journey UI. Test baru untuk logika, kontrak sinkronisasi,
atau otorisasi masuk ke tier integration, bukan ke E2E.

## CI

`.github/workflows/ci.yml` punya tiga job (`TESTING.md` §8 workspace):

| Job | Isi |
|---|---|
| `ci` | lint tanpa warning (`--max-warnings 0`), typecheck, `test:coverage` terhadap service Postgres, build |
| `e2e` | build image produksi dari `Dockerfile`, jalankan container (`--network host`, entrypoint menjalankan migrasi), seed akun uji dari checkout, lalu Playwright dengan `E2E_BASE_URL` ke container |
| `security` | `bun audit --audit-level=high`, gitleaks CLI (rentang PR; seluruh riwayat saat push ke main), zizmor. On `schedule`/`workflow_dispatch` only the audit runs |

- Env produksi (`NODE_ENV=production`, secret fiktif per run) hanya ada di
  `docker run -e`. Seed berjalan di host dengan `NODE_ENV=test`, karena seed
  menolak produksi.
- Image dibangun sekali. Setelah Playwright lulus, workflow menulis
  `bukti-e2e.json` (revisi `github.sha`, digest build, platform, run id, hasil
  `lulus`). `scripts/promosikan-image.sh` memvalidasi bukti itu terhadap
  identitas invocation — revisi, run id, dan platform dari environment CI,
  bukan dari isi bukti — dan menolak sebelum mutasi Docker apa pun bila bukti
  hilang, rusak, tidak lulus, atau milik revisi/run/platform lain. Registry
  uji hanya loopback HTTP (`127.0.0.1:<port>`, port dipilih Docker per
  invocation agar beberapa job di runner yang sama tidak berebut port),
  container bernama unik per invocation, tanpa sudo dan tanpa menulis trust
  global Docker; cleanup hanya menghapus container dan tag kandidat yang
  benar-benar dibuat invocation itu. Promosi menyalin
  manifest di sisi registry dan membaca digest tag kandidat maupun tujuan
  langsung dari registry; tag dibuat hanya bila digest sama dengan bukti.
  Tag `menara:ci` bukan identitas. Registry ikut mati dengan runner. Job ini
  tidak memakai secret deploy dan tidak men-deploy produksi. Ini bukan bukti
  job `quality` atau `security` (ADR 0003 workspace).
- Kesiapan container dicek lewat `/api/health` (`status: ok`) lalu `/login`.
  Saat gagal, job mencetak `docker logs` dan mengunggah `e2e-trace`.
- Semua `uses:` dipin SHA dengan komentar versi; `concurrency` membatalkan run
  PR yang tergantikan.
- Draft PRs skip `ci` and `e2e` (job-level `if`); marking a PR ready starts
  them (`ready_for_review` trigger). `security` still runs on drafts. Open
  one PR per ticket, push to the branch freely: a bare branch push triggers
  nothing. The workspace policy is `TESTING.md` §8 "PR cadence and CI
  triggers". An opt-in `pre-push` hook runs `bun run check`:
  `git config core.hooksPath .githooks` (skip once with `SKIP_PREPUSH=1`).
- Not done: skipping `e2e` for docs-only PRs. A `changes` job would take a
  slot on the same two self-hosted runners, so it adds queue wait; revisit
  if the queue clears.
- Ambang audit `high`. Override akar di `package.json` hanya dipakai ketika
  dependency induk masih membatasi versi rentan; hapus saat induk mendukung
  perbaikan: `browserslist` 4.28.7 (Next/Babel), `fast-uri` 3.1.9
  (ESLint/Prisma), `minimatch@<4`→`brace-expansion` 1.1.21 dan
  `minimatch@>=10`→`brace-expansion` 5.0.12 (dua mayor minimatch tidak
  kompatibel; ESLint 10 tertahan peer range `eslint-config-next`),
  `js-yaml` 4.3.2 (ESLint), `sharp` 0.35.5 (Next), `source-map-js` 1.2.2
  (PostCSS/Prisma), serta `zod` 4.6.7
  (eslint-plugin-react-hooks). Regenerasi `bun.lock` selalu dengan Bun
  ter-pin (`packageManager`, 1.4.5); format lockfile Bun 1.4+ tidak terbaca
  Bun 1.3.x.
- **Scheduled audit.** The workflow also runs daily (`schedule`, 22:17 UTC =
  06:17 WITA) and on `workflow_dispatch`. Those events run only the
  `security` job's `bun audit --audit-level=high` on `main`; `ci`, `e2e`,
  gitleaks and zizmor are skipped. The concurrency group includes the event
  name, so a scheduled run never cancels a push-to-main run. A red scheduled
  run means a new advisory against unchanged dependencies. The PR-time audit
  stays blocking, so fix it on `main` in its own PR before it fails
  unrelated PRs; the schedule only gives the earlier warning. Prefer an in-range lockfile
  bump (`bunx bun@1.4.5 update <pkg>` or `bunx bun@1.4.5 install` after
  editing the range); add a root `overrides` entry only when a parent still
  pins the vulnerable range, and list it in the bullet above.
- **Dependabot** (`.github/dependabot.yml`): weekly (Monday 06:00 WITA)
  version updates for the `bun` ecosystem (`bun.lock`) and `github-actions`.
  Minor and patch npm updates arrive as one grouped PR; majors arrive one per
  PR; all actions updates are grouped. A 7-day `cooldown` skips releases
  younger than a week, because PRs install packages on the persistent
  self-hosted runner. Dependabot's updater runs Bun 1.4.x and reads and writes
  `bun.lock` lockfileVersion 1–3 (dependabot-core#16485); the repo pins Bun
  1.4.5, so its lockfile normally installs in CI unchanged. If a Dependabot
  PR's `bun install --frozen-lockfile` fails anyway, restore `bun.lock` from
  `main` on the PR branch and run `bunx bun@1.4.5 install` (Bun pinned in
  `packageManager`) to re-apply only that PR's `package.json` change.
  Dependabot security updates
  (alerts) are a separate repository setting.
- **`e2e` timeout 30 min.** On `bps6500` a cold image build takes 10–14 min
  (3 min on the earlier `ubuntu-latest` runner) and the tests about 4 min, so
  the old 20-min limit cut off runs that were already promoting. In the
  Dockerfile `runner` stage, `COPY --from=deps .../node_modules
  /opt/prisma/node_modules` is the first layer. It depends only on
  `package.json` and `bun.lock`, so the runner's BuildKit cache reuses it when only source
  changes. Earlier it came after the builder layers and was recopied on every
  run (about 3 min).
- `.gitleaksignore` memuat fingerprint nilai fiktif di fixture test. Tambah
  entri hanya untuk nilai yang terbukti bukan secret, dengan komentar alasan.

## Skill verifikasi

[`verify-menara`](../.claude/skills/verify-menara/SKILL.md) menyetir aplikasi
seperti pengguna (`TESTING.md` §5d): launch di port bebas dengan DB
`menara_<slug>_verify_<run-id>_test`, Playwright headless memakai storage state
`e2e/.auth/`, bukti di `test-results/verify/<feature-id>/`. Peta fitur di
[`features/`](../.claude/skills/verify-menara/features/README.md). Tier complex
dan high-risk tetap mewajibkan verify sesuai aturan repo/workspace. Permukaan
perubahan memilih skenario di dalam minimum itu, bukan mencabutnya. Bukti
drive hanya boleh dipakai ulang bila revisi sumber (termasuk diff lokal),
cakupan fitur/skenario, dan environment sama, dengan artefak asli yang masih
dapat diperiksa. Nama journey atau HEAD yang sama tidak cukup. Bukti otomatis
lain tidak menggantikan drive wajib. Jika drive terhalang, laporkan gap-nya;
job CI wajib juga tetap dijalankan. Catatan sesi disimpan di handoff/bukti
lokal, bukan sebagai dependensi dokumentasi yang dilacak git.

- `bun run test:e2e` memakai subdirektori per run dan tidak mengosongkan
  `test-results/verify/`. Perintah Playwright lain dengan output default di
  `test-results/` masih dapat menghapusnya.

## Impor melalui UI

`tests/pegawai-import.integration.test.ts` membuktikan izin HTTP, Gabung aman,
konfirmasi Snapshot penuh, soft delete, penonaktifan akun, rollback audit,
dan tombstone konsisten dengan endpoint snapshot/changes. Suite konflik ABK
dan pemetaan nama membuktikan observasi/riwayat, koreksi, idempotensi, scope,
keunikan, target sah, audit atomik, serta preview yang kedaluwarsa.

Apply ABK mengunci seluruh tabel baseline (termasuk target yang belum ada)
sebelum membangun ulang rencana dalam transaksi READ COMMITTED. Digest mengikat
berkas, pemetaan relevan, kandidat nama, serta nilai baseline referensi,
pegawai, penugasan, formasi, kebutuhan, dan detail yang dibaca rencana.
Perubahan konkuren ditolak sebagai 409 tanpa retry; impor dapat menunggu
koreksi atau menahan mutasi tabel tersebut selama transaksi berlangsung.

`tests/abk-upload-freshness.integration.test.ts` membuktikan kebutuhan target
yang berubah, pegawai exact-match berpindah satker, rebuild setelah menunggu
koreksi, dan rollback penulisan rencana. Suite konflik juga membuktikan
riwayat saat dua penempatan sah bersamaan mengubah konflik aktif.

Perjalanan image/source dipisah agar guard penolakan dataset demo tetap utuh:

```bash
bun run test:e2e
E2E_REFERENCE_ONLY=1 bun run test:e2e
```

Run pertama memakai demo untuk matriks peran/axe dan PAK. Run kedua membuat
DB disposable baru berisi referensi + akun uji tanpa pegawai demo, lalu
menjalankan `import-ui-cutover.spec.ts` dan `pemetaan-abk.spec.ts` secara serial:
instalasi kosong → UI pegawai → UI ABK → perencanaan → tombstone Sync API,
serta CRUD pemetaan dan penolakan stale preview. CI menjalankan keduanya
terhadap image produksi yang sama, dengan database terpisah sebelum promosi.
Tidak ada seed/migrasi ke database pengembangan atau produksi dari suite.

Fixture `e2e/import-journey.ts` menyimpan baris awal tabel yang dimutasi dan
mengembalikannya pada teardown setiap tes, termasuk ketika assertion gagal.
Kedua perjalanan tetap serial di DB referensi disposable; tidak menghapus
data fixture milik tes lain, dan retry mulai dari keadaan awal yang sama.

Drive `verify-menara` tetap terpisah:

- `pegawai-import`: launch default dengan demo, lalu filter `-g pegawai-import`.
- `abk-konflik`: cleanup instance lama, jalankan
  `VERIFY_REFERENCE_ONLY=1 .claude/skills/verify-menara/scripts/verify.ts launch`,
  lalu filter `-g abk-konflik`. Mode ini menanam referensi + akun uji saja.

Setiap drive memakai Chromium headless, menyimpan screenshot/ARIA serta
hasil DB baca-saja di `test-results/verify/<feature-id>/`, lalu cleanup
instance miliknya. Bukti lama tidak menggantikan run atas revisi berbeda.

### Checklist review impor dan riwayat

Gunakan saat perubahan menyentuh preview/apply atau riwayat turunan:

1. Petakan seluruh baseline yang dibaca rencana: referensi, kandidat pegawai,
   pemetaan, penempatan, dan nilai target, termasuk target yang belum ada.
   Periksa bahwa perubahan baseline tetap terdeteksi meskipun hasil rencana
   akhirnya sama; digest hasil write saja tidak cukup.
2. Telusuri awal transaksi, urutan lock, pembacaan baseline, dan rebuild
   rencana. Pembacaan yang menentukan validasi atau transisi riwayat harus
   terlindungi; setelah menunggu lock, gunakan state committed terbaru.
   Sertakan writer di luar alur pemetaan dan kemungkinan insert target baru.
3. Periksa penolakan preview kedaluwarsa (409) serta rollback data, audit,
   dan outbox yang terkait. Validasi di luar transaksi bukan bukti bahwa
   apply memakai baseline yang sama.
4. Untuk riwayat konflik, telusuri dua perubahan penempatan yang sah dan
   bersamaan: state awal dibaca setelah lock, lalu observasi dan transisi
   mencerminkan urutan commit tanpa kehilangan perubahan.

Gunakan regresi DB nyata di
`tests/abk-upload-freshness.integration.test.ts` dan
`tests/abk-conflicts.integration.test.ts` sebagai bukti dan pola uji.
Mock lock atau assertion digest saja tidak membuktikan perilaku saat menunggu
transaksi lain.
