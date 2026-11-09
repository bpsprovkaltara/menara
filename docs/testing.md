# Testing

Fakta testing Menara. Aturan universal (DB disposable, akun seragam, browser
headless) ada di `TESTING.md` workspace dan tidak disalin di sini.

## Lane dan perintah

Lane Menara: server-bun, e2e, docker (`TESTING.md` §2a). Kode server dites
di Bun (`bun --bun vitest`); Playwright berjalan di Node 24 (`.node-version`).

| Tier | Perintah | Isi |
|---|---|---|
| Cepat, tanpa service | `bun run check` | lint + typecheck + `test:unit` |
| Unit | `bun run test:unit` | project Vitest `unit`: semua `tests/**/*.test.ts` kecuali `*.integration.test.ts`; tanpa DB/Redis/jaringan |
| Integrasi | `bun run test:integration` | project `integration`: `tests/**/*.integration.test.ts` terhadap DB uji worktree, termasuk konkurensi outbox sync |
| Keduanya | `bun run test` | unit + integrasi |
| Gate CI | `bun run test:coverage` | unit + integrasi dengan threshold coverage |
| E2E | `bun run test:e2e` | Playwright, smoke matriks peran + axe (`E2E_SKIP_BUILD=1` memakai `.next` yang ada) |

- Test yang memakai `safeTestDatabaseUrl()` wajib bernama
  `*.integration.test.ts`; di project `unit` helper itu melempar error, jadi
  salah tempat gagal, bukan skip diam-diam.
- Project `integration` tanpa `TEST_DATABASE_URL` gagal di globalSetup.
  `bun run check` tidak butuh DB.
- Test workbook ABK/PAK nyata (9 test, `skipIf`) hanya jalan bila berkas
  sumber tersedia di luar repo; data pegawai asli tidak masuk repo.

## Coverage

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
  (reporter `json-summary`) dari run yang lulus; berkas yang hilang membuat
  langkah upload gagal (`if-no-files-found: error`). Threshold tidak boleh
  turun, termasuk saat penyebut atau provider berubah (`TESTING.md`
  workspace §5a).
- Bukti negatif memakai `bun run test:coverage --coverage.thresholds.lines=100`
  (ditambah direktori laporan scratch): test lulus, proses gagal karena
  lines 41,65% di bawah 100%. Override CLI ini tidak disimpan di konfigurasi.
  Setelah promosi threshold, `bun run check` dan `bun run test:coverage`
  lulus; hasil pengukuran tetap sama. Run CI yang lulus menyediakan ringkasan
  melalui artefak `coverage-summary`; keberadaan konfigurasi upload bukan
  bukti bahwa upload untuk perubahan yang belum di-merge sudah dijalankan.
- Gate sync 80% (lines/functions/branches/statements) tetap berlaku khusus
  `src/core/services/pegawai-change-log.ts` dan
  `src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`, kini dihitung
  dari seluruh suite, bukan hanya test sync.

## Aturan lint test

`eslint.config.mjs` (blok `test/*`) menegakkan `TESTING.md` §5b sebagai
error: `@vitest/eslint-plugin` di `tests/`, `eslint-plugin-playwright` di
`e2e/`, dan `require-description` dari
`@eslint-community/eslint-plugin-eslint-comments` di keduanya. `node:assert`
dan helper `expectCode` dihitung sebagai assertion; `expect(nilai, pesan)`
diizinkan.

## Basis data test

- Isi `TEST_DATABASE_URL` di `.env.test` (salin dari `.env.test.example`):
  URL server PostgreSQL 16 lokal beserta user, tanpa nama DB. Worktree tanpa
  `.env.test` sendiri memakai milik checkout utama. CI mengisi variabel yang
  sama di workflow.
- globalSetup Vitest (`tests/global-setup.ts`) memakai
  `tests/helpers/menara-test-db.ts`:
  1. slug = `main` untuk checkout utama, nama folder worktree (snake_case)
     untuk worktree lain; `TEST_DB_SLUG` menimpanya;
  2. nama di luar `^[a-z0-9_]+_test$` ditolak sebelum query pertama;
  3. templat `menara_<slug>_tmpl_test` dimigrasikan (`prisma migrate deploy`)
     hanya bila hash `prisma/migrations` berubah;
  4. DB run `menara_<slug>_test` dibuat ulang dari templat setiap run.
- Dua worktree memakai dua DB sehingga suite integrasi dapat berjalan
  bersamaan. Tanpa `TEST_DATABASE_URL`, project integrasi gagal.
- `DATABASE_URL` aplikasi tidak pernah dipakai test. DB yatim (worktree sudah
  dihapus) didaftar `python3 scripts/gc-test-dbs.py` di workspace.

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

## E2E

- Pasang browser sekali: `bunx playwright install chromium`.
- `playwright.config.ts` memilih port bebas, lalu webServer
  (`reuseExistingServer: false`) menjalankan `e2e/siapkan-db.ts` (DB
  `menara_<slug>_e2e_test` dari templat worktree, lalu `db:seed` dengan data
  demo dan akun uji), `bun run build`, dan `next start`. Secret auth dibuat
  acak per run.
- Project `setup` (`e2e/auth.setup.ts`) login UI sekali per akun aktif dan
  menyimpan `storageState` di `e2e/.auth/` (di-gitignore).
- `e2e/matriks-peran.spec.ts`: tiap akun membuka halaman utamanya lalu
  di-redirect `requirePageRole` saat membuka halaman peran lain; akun
  `nonaktif` tidak bisa masuk.
- Chromium headless; trace, screenshot, dan video hanya disimpan saat gagal
  di `test-results/`. Job CI `e2e` mengunggahnya sebagai artefak `e2e-trace`.
- Halaman utama tiap peran dipindai axe (`e2e/aksesibilitas.ts`, tag WCAG
  2.0/2.1/2.2 A dan AA); pelanggaran serious/critical menggagalkan test.
  Aturan `color-contrast`, `aria-valid-attr-value`, dan `aria-prohibited-attr`
  dimatikan sementara karena pelanggarannya berasal dari design-system
  (bpsprovkaltara/design-system#28, #29, #30). Hapus dari `ATURAN_DIMATIKAN`
  saat issue-nya selesai.
- Di CI (`CI` terisi) `forbidOnly` dan `failOnFlakyTests` aktif dengan retry 1
  hanya untuk trace: test yang lulus setelah retry tetap gagal. Lokal retry 0.
- `E2E_BASE_URL` mengganti webServer lokal dengan server luar (mis. image
  produksi di CI); tanpa webServer dan tanpa DB lokal. Akun uji harus sudah
  di-seed di server itu.

## CI

`.github/workflows/ci.yml` punya tiga job (`TESTING.md` §8 workspace):

| Job | Isi |
|---|---|
| `quality` | lint tanpa warning (`--max-warnings 0`), typecheck, `test:coverage` terhadap service Postgres, build |
| `e2e` | build image produksi dari `Dockerfile`, jalankan container (`--network host`, entrypoint menjalankan migrasi), seed akun uji dari checkout, lalu Playwright dengan `E2E_BASE_URL` ke container |
| `security` | `bun audit --audit-level=critical`, gitleaks CLI (rentang PR; seluruh riwayat saat push ke main), zizmor |

- Env produksi (`NODE_ENV=production`, secret fiktif per run) hanya ada di
  `docker run -e`. Seed berjalan di host dengan `NODE_ENV=test`, karena seed
  menolak produksi.
- Kesiapan container dicek lewat `/api/health` (`status: ok`) lalu `/login`.
  Saat gagal, job mencetak `docker logs` dan mengunggah `e2e-trace`.
- Semua `uses:` dipin SHA dengan komentar versi; `concurrency` membatalkan run
  PR yang tergantikan.
- Ambang audit `critical` karena temuan `high` yang tersisa transitif; naikkan
  ke `high` setelah dependency-nya diperbarui.
- `.gitleaksignore` memuat fingerprint nilai fiktif di fixture test. Tambah
  entri hanya untuk nilai yang terbukti bukan secret, dengan komentar alasan.

## Skill verifikasi

[`verify-menara`](../.claude/skills/verify-menara/SKILL.md) menyetir aplikasi
seperti pengguna (`TESTING.md` §5d): launch di port bebas dengan DB
`menara_<slug>_verify_test`, Playwright headless memakai storage state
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

- `bun run test:e2e` mengosongkan `test-results/`, termasuk bukti verify.
