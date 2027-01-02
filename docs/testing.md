# Testing

Menara uses the `server-bun`, `e2e` and `docker` lanes in the workspace testing standard. Server tests use `bun test` under workspace ADR 0003. Playwright uses Node 24 from `.node-version`.

## Lanes and commands

<a id="lane-dan-perintah"></a>

| Lane | Command | Scope |
|---|---|---|
| Quick, service-free | `bun run check` | Lint, typecheck and unit tests |
| Unit | `bun run test:unit` | `scripts/test.ts unit` runs `tests/**/*.test.ts` except `*.integration.test.ts` with `bun test --isolate`. No DB, Redis or network required. |
| Integration | `bun run test:integration` | Runs `tests/**/*.integration.test.ts` against a worktree test DB, including sync outbox concurrency. Requires `TEST_DATABASE_URL`. |
| Unit and integration | `bun run test` | Both server lanes |
| CI coverage gate | `bun run test:coverage` | Both server lanes and the thresholds in `scripts/coverage-thresholds.json` |
| E2E | `bun run test:e2e` | Playwright, role matrix and axe. `E2E_SKIP_BUILD=1` reuses an existing `.next` build. |
| Summary screenshots | `E2E_SCREENSHOTS=1 bun run test:e2e` | Only `e2e/ringkasan-screenshot.spec.ts`: full-page PNGs of `/perencanaan`, `/kenaikan-pangkat` and `/mutasi` at 1440 px and 390 px in `test-results/ringkasan-screenshots/`. Excluded from the normal E2E run; the `UI screenshots` workflow runs it on pull requests that touch those pages, drafts included. |

Name tests that call `safeTestDatabaseUrl()` with the `*.integration.test.ts` suffix. The helper throws in the unit lane. Roster, ABK, matcher, buffer and PAK contract tests use tracked synthetic workbooks from `tests/fixtures/`.

## `bun test` runner (workspace ADR 0003)

<a id="runner-bun-test-adr-workspace-0003"></a>

- Use `scripts/test.ts` via the package scripts. It isolates files so `mock.module` cannot leak, terminates hangs using `MENARA_TEST_TIMEOUT_MS` (default 10 minutes) and creates and cleans up the integration DB. CI uses the wrapper.
- Use synchronous `vi.mock` factories with static imports of dependencies. An async factory awaiting `import(...)` can hang the run. Dynamically import the mocked module after installing the mock, as in `abk-name-mapping.integration.test.ts`.
- Bun lacks `vi.doMock`, `vi.resetModules`, `importOriginal` and `inject`. Register each mock once per file. Reload a module with a query, e.g. `import("../x.ts?run=2")`, capture the original with `await import` before mocking, and configure lanes with `MENARA_TEST_PROJECT` and `MENARA_TEST_DATABASE_URL`.
- `tests/helpers/bun-compat.ts` supplies `hoisted`, `stubEnv`, `unstubAllEnvs`, `describeRunIf`, `itRunIf` and `poll`. Use `setSystemTime` from `bun:test` for dates. Wrap lazy Prisma promises such as `$executeRawUnsafe` in `Promise.resolve(...)` before `expect(...).rejects`.
- ESLint uses `@vitest/eslint-plugin` only as a linter. Keep `settings.vitest.vitestImports: ["bun:test"]` so it catches focused tests, missing assertions and duplicate titles.

## Coverage

The native Bun gate measures lines and functions. Bun emits per-file function totals (FNF/FNH) and omits branches and statements. `scripts/coverage-gate.ts` runs unit and integration with separate LCOV reports, adds line hits, and takes the maximum function hit count per file as a lower bound. `scripts/coverage-impor-semua.test.ts` imports in-scope files to record executable lines. The merge discards hits from that inventory run. The gate logs files it cannot load outside Next, including `src/app/layout.tsx` with `next/font`.

The committed floors are in `scripts/coverage-thresholds.json`. CI rejects lower coverage and uploads `coverage/coverage-summary.json` as `coverage-summary`. Upload fails if the file is missing. To prove that the gate rejects a drop, a scratch run can use a temporary higher floor and restore the threshold afterwards. An example used 60% lines and exited 1 with `lines (global): … < 60%`.

The employee sync floor is 80% lines/functions for `src/core/services/pegawai-change-log.ts` and `src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`, evaluated across the full suite. The Kinara team sync consumer also has 80% floors (issue #85). The file list includes `tim-sync/*`, `PrismaKinaraTimSyncStore`, `KinaraTimHttpClient`, `kinara/config`, `kinara-tim-sync.validation` and the `/api/v1/sinkronisasi-tim` route. Bun counts intermediate lines in multiline SQL template literals as uncovered. The store uses one line per raw SQL statement. `tests/kinara-tim-penjaga.test.ts` rejects any other writer to the `kinara_tim_*` read copies.

<details>
<summary>Historical coverage measurements and decisions</summary>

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

</details>

## Test lint rules

<a id="aturan-lint-test"></a>

`eslint.config.mjs` applies `@vitest/eslint-plugin` to `tests/`, `eslint-plugin-playwright` to `e2e/`, and `@eslint-community/eslint-plugin-eslint-comments` with `require-description` to both. `node:assert` and `expectCode` count as assertions. `expect(nilai, pesan)` is allowed.

The `test/reference-import-fixture` rule blocks value imports and re-exports from `@playwright/test` in `e2e/import-ui-cutover.spec.ts` and `e2e/pemetaan-abk.spec.ts`, including aliases and namespaces. Import `test` and `expect` from `./import-journey`. Playwright type imports are valid. Register new reference-only specs in the rule and in `playwright.config.ts`.

## Test database

<a id="basis-data-test"></a>

Copy `.env.test.example` to `.env.test` and set `TEST_DATABASE_URL` to the authenticated local PostgreSQL 16 server URL without a database name. A worktree without its own file uses the main checkout's file. CI sets the variable in the workflow. App `DATABASE_URL` is excluded from test DB selection.

`scripts/test.ts` uses `tests/helpers/database-uji.ts` and `menara-test-db.ts`:

1. Use `main` or the worktree directory name converted to snake_case. `TEST_DB_SLUG` overrides it. Long slugs include a shortened hash to fit PostgreSQL's identifier limit.
2. Reject non-local hosts or generated database names outside `^[a-z0-9_]+_test$` before queries.
3. Migrate `menara_<slug>_tmpl_test` with `prisma migrate deploy` when the migration hash changes.
4. Clone `menara_<slug>_<run-id>_test` per run. A PostgreSQL advisory lock serializes template updates and cloning, and teardown drops only the run DB.

An interrupted run can leave its DB. The workspace GC excludes run-ID databases because active runs cannot be determined from the name. Confirm ownership and that the run ended before manual cleanup.

## Populated migration test

<a id="migrasi-terisi"></a>

`tests/migrasi-terisi.integration.test.ts` builds the previous schema from `prisma/migrations` without the last migration. It seeds synthetic tickets from two units with employee and entry relations, nulls and duplicate titles, then runs `prisma migrate deploy` using the production migration directory. Test recovery uses `CREATE DATABASE ... TEMPLATE` from a disposable pre-migration snapshot and discards the migrated DB. Recovery loses writes after the snapshot. Prisma supplies no automatic down migration. Changed SQL updates `hashMigrasi` and rebuilds the template. `PRISMA_MIGRATIONS_PATH` is only for this test.

## Employee journey

<a id="perjalanan-pegawai"></a>

`tests/perjalanan-pegawai.integration.test.ts` verifies that a KEPALA can recommend an employee in their unit for transfer using `POST /api/v1/rekomendasi`, persisting `rekomendasi_kepala`. It replaces only NextAuth `auth()`. Real guards, role reloading, use cases and Prisma run on the test DB.

No session returns 401. PEGAWAI returns 403 without creating a row. Cross-unit GET returns an empty list. Cross-unit POST and DELETE refuse the operation and leave existing rows intact. A non-UUID `pegawaiId` returns 400. The separate role-matrix smoke opens each role's landing page, scans it with axe and checks a denied page. Earlier notes mention three mutation witnesses for `upsertDenganAudit` and scope checks. The original failing runs have yet to be located.

## Test accounts

<a id="akun-uji"></a>

`prisma/akun-uji.ts` defines these fictional accounts with password `Test1234!`. The development seed `bun run db:seed` adds them idempotently with demo data enabled and rejects production, non-local DB hosts and names outside `menara`, `*_dev` or `*_test`. Production bootstrap uses `SEED_DEMO_DATA=false`.

| Email | Role | Employee or unit | Purpose |
|---|---|---|---|
| `superadmin@test.local` | SUPER_ADMIN | — | SUPER_ADMIN-only actions |
| `admin@test.local` | ADMIN | — | HR reads and writes |
| `kepala@test.local` | KEPALA | Demo provincial head | Nonempty head scope |
| `pegawai@test.local` | PEGAWAI | Demo provincial statistician | `/saya` |
| `pegawai2@test.local` | PEGAWAI | Demo pranata, Malinau | Cross-unit isolation |
| `nonaktif@test.local` | Inactive PEGAWAI | — | Login denied |
| `tanpaunit@test.local` | PEGAWAI | No employee | Access denied without unit |

Legacy development bootstrap still has `admin@menara.dev` / `Admin123!`. The employee link once on `pegawai@menara.dev` now belongs to `pegawai@test.local`.

Read-only role-matrix tests share these accounts. Mutating tests use `akunWorker(akun, { runId, worker })`, which supplies `lokal+<run-id>-<worker>@test.local`, derived ID, same role and password, and no demo employee link. Restore each test's changes at teardown. A reused suffix identifies the same account and the last assignment wins. `e2e/isolasi-worker.spec.ts` uses admin workers `a` and `b`.

## E2E

- Prepare Chromium with `bunx playwright install chromium`. Run `bun run test:e2e` through `scripts/browser-slot.sh` at the designated gate. Locally `with-browser-slot` must be on PATH. The workspace installs it with `python3 ../../setup/machine-sync.py apply --only local-bin-links` from the app checkout. CI skips the local slot. If no slot becomes available, the command exits 75 without launching.
- Use headless Chromium and workers from `PW_WORKERS` (default 2). `globalTimeout` caps the run at 45 minutes. `E2E_REFERENCE_ONLY=1` runs with one worker. Parallel runs within a checkout need a pre-existing build via `E2E_SKIP_BUILD=1`.
- `e2e/accounts-sso.spec.ts` uses a second server (`e2e/sso-server.ts`, `E2E_SSO_PORT`) with SSO on, a fake Accounts and the same build and database. It is the only test that proves `src/proxy.ts` is part of the build. Set `E2E_ACCOUNTS_URL` and `E2E_ACCOUNTS_SECRET` to use a real local Accounts. Skipped with `E2E_BASE_URL`.
- Local `webServer` uses a free port with `reuseExistingServer: false`. `e2e/siapkan-db.ts` clones `menara_<slug>_e2e_<run-id>_test`, seeds the selected data and accounts, builds and starts Next with an auth secret generated per run. Setting `E2E_BASE_URL` bypasses local server and DB setup. Seed that target's isolated test DB first.
- The setup project logs in active accounts through the UI. It stores `storageState` in `e2e/.auth/<run-id>/` and replaces `+` with `_` for worker filenames. Teardown removes the run's storage state and DB even on failure.
- `e2e/matriks-peran.spec.ts` checks each role's primary page, a redirect on a prohibited page through `requirePageRole`, and inactive login denial. The axe scan covers WCAG 2.0/2.1/2.2 A and AA, and fails on serious or critical violations. `ATURAN_DIMATIKAN` disables `color-contrast`, `aria-valid-attr-value` and `aria-prohibited-attr` pending design-system issues #28, #29 and #30.
- `e2e/layanan.spec.ts` holds every Layanan flow that writes: SK copy request, surat tugas (requester, mitra import, petugas), petugas assignment and Kabag Umum role. They share the provinsi satker and its petugas, so keep them in one file, which Playwright runs in order on one worker. Each test restores the seed state before and after it runs.
- Use `kueri` from `e2e/langkah.ts` for DB preconditions and side-effect assertions. It only accepts a local `*_test` database.
- CI enables `forbidOnly` and `failOnFlakyTests` with one retry for a trace. Local retries are zero. Trace, screenshot and video on failure are under `test-results/<run-id>/`; CI publishes `e2e-trace`.
- Before reading the DB after a UI action, wait for a UI state specific to completion. For example, `isolasi-worker.spec.ts` waits for the new profile button to become disabled before reading `active_role`. The current page URL can already satisfy `toHaveURL`.

## Lane profile

<a id="profil-lane"></a>

Most tests use the unit and integration lanes. Route handlers and server actions run against isolated Postgres for behavior, sync contracts and authorization. Browser coverage handles role-matrix smoke with axe, login and key UI journeys.

## CI

`.github/workflows/ci.yml` runs these jobs on the configured [CI runners](ci-runners.md).

| Job | Evidence |
|---|---|
| `ci` | Lint with `--max-warnings 0`, typecheck, Postgres-backed `test:coverage`, build |
| `e2e` | Build the production Dockerfile once. Run the image with entrypoint migrations on a per-job Docker network and expose the app on loopback. Seed test accounts from the checkout and run Playwright via `E2E_BASE_URL` for both the standard and reference-only scenarios. |
| `security` | `bun audit --audit-level=high`, gitleaks CLI over the PR range or `HEAD` on main, and zizmor. Scheduled and manual events run only the audit. |

- CI passes fake secrets and `NODE_ENV=production` to `docker run -e`. Host-side seed uses `NODE_ENV=test`. Poll `/api/health` for `status: ok`, then `/login`. On failure inspect `docker logs` and `e2e-trace`.
- Playwright success generates `bukti-e2e.json` with `github.sha`, digest, platform, run ID and result `lulus`. `scripts/promosikan-image.sh` validates each field against the CI invocation, refusing missing, malformed, failing or mismatched evidence before touching Docker. Image promotion copies the manifest within a temporary loopback HTTP registry on a Docker-assigned port and compares both registry digests to the evidence. The container name is unique. Cleanup affects only containers and candidate tags created by that invocation. No sudo, global Docker trust, production secret or deployment is involved. The tag `menara:ci` alone carries no identity. This proof covers E2E; the other jobs have independent results.
- Pin actions to SHA with version comments and use concurrency to cancel superseded PR runs. Draft PRs run security and defer `ci` and `e2e` until `ready_for_review`. A bare branch push triggers no checks. Opt in to `bun run check` on push with `git config core.hooksPath .githooks`. One-time skip uses `SKIP_PREPUSH=1`. Docs-only PRs still run E2E.
- The audit runs daily at 22:17 UTC (06:17 WITA) and on `workflow_dispatch`. Event name separates its concurrency group from push. Keep PR-time audit blocking. For a new advisory, update within range (`bunx bun@1.4.5 update <pkg>`), or edit the range and use `bunx bun@1.4.5 install`. Root overrides are for parents that still pin a vulnerable range. Check `package.json` for versions and `bun.lock` for resolution. Bun 1.3.x cannot read the Bun 1.4+ lock format.
- Dependabot updates Bun and GitHub Actions on Mondays at 06:00 WITA. It groups minor/patch npm updates and actions updates, and opens major npm updates separately. A seven-day cooldown protects persistent self-hosted runners from newly released versions. It supports Bun 1.4.x lockfile versions 1–3 (dependabot-core#16485). For a frozen-lockfile failure in a Dependabot PR, restore `bun.lock` from main on the PR branch and regenerate only the manifest change with `bunx bun@1.4.5 install`. Security alerts are a separate setting.
- E2E has a 30-minute CI timeout. Historical cold builds on `bps6500` were 10–14 minutes, with roughly four minutes for tests. The runner's first Dockerfile layer copies `/opt/prisma/node_modules` from deps so BuildKit can reuse it on source-only changes.
- Add `.gitleaksignore` fingerprints only for verified fictional fixture values and include a reason.

## Verification skill

<a id="skill-verifikasi"></a>

[`verify-menara`](../.claude/skills/verify-menara/SKILL.md) launches a free port and `menara_<slug>_verify_<run-id>_test`, drives headless Chromium with `e2e/.auth/` and captures evidence at `test-results/verify/<feature-id>/`. Complex and high-risk work uses the relevant scenarios as required by Menara. Reuse requires the same source revision including local changes, same scenarios and environment, and access to the original artifacts. Report a blocked drive and retain the required CI jobs. [Feature map](../.claude/skills/verify-menara/features/README.md).

`bun run test:e2e` puts results in a separate directory per run and preserves `test-results/verify/`. Other Playwright commands with default output can remove it.

## UI imports

<a id="impor-melalui-ui"></a>

`tests/pegawai-import.integration.test.ts` covers HTTP permissions, **Gabung aman**, confirmed **Snapshot penuh**, soft deletion, account deactivation, audit rollback and matching tombstones from snapshot and changes. The ABK conflict and mapping suites cover observations and history, corrections, idempotency, scope, uniqueness, target validity, atomic audit and stale preview.

ABK apply locks all baseline tables, including the gaps of yet-uncreated targets, before rebuilding the plan in a READ COMMITTED transaction. Its digest binds the file, relevant mappings and name candidates, master data, employees, assignments, formations, staffing needs and details read by the plan. Concurrent changes reject with 409 without retry. Apply can wait on corrections or hold mutations while its transaction runs. `tests/abk-upload-freshness.integration.test.ts` exercises changed needs, moved exact-match employees, a rebuild after waiting for correction and write rollback. The conflict suite also covers concurrent valid placements and ordered history.

Separate the demo and reference-only image/source journeys to preserve the guard against demo imports.

```bash
bun run test:e2e
E2E_REFERENCE_ONLY=1 bun run test:e2e
```

The first covers role matrix, axe and PAK. The second creates a new reference-only DB with test accounts and runs `import-ui-cutover.spec.ts` and `pemetaan-abk.spec.ts` serially. It covers an empty install through employee import, ABK import, planning and a Sync API tombstone, plus mapping CRUD and stale-preview rejection. CI exercises both on the same production image using separate disposable databases. `e2e/import-journey.ts` saves each mutated fixture table's original rows and restores them at teardown, including on failed assertions.

For `verify-menara`, launch the default demo and filter with `-g pegawai-import`. For `abk-konflik`, clean up the old instance, start `VERIFY_REFERENCE_ONLY=1 .claude/skills/verify-menara/scripts/verify.ts launch` and filter with `-g abk-konflik`. Reference mode seeds reference data and test accounts. Each drive uses headless Chromium, captures screenshots, ARIA and read-only DB evidence, then cleans up its own instance.

### Import and history review checklist

<a id="checklist-review-impor-dan-riwayat"></a>

1. Map the complete baseline, including unset targets. Confirm that baseline changes invalidate the preview even when the resulting writes would be identical.
2. Trace transaction start, lock order, baseline reads and rebuild. Include writers outside the mapping flow and possible new targets. Re-read committed state after waiting for a lock.
3. Verify stale-preview rejection (409) and rollback of data, audit and outbox. Exercise validation inside the transaction.
4. Trace concurrent valid assignments for conflict history. Assert that post-lock observations and transitions follow commit order without losing updates.

Use the real DB regressions in `tests/abk-upload-freshness.integration.test.ts` and `tests/abk-conflicts.integration.test.ts` as proof of behavior while a concurrent transaction holds a lock.
