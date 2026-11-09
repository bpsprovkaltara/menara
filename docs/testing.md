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

Provider istanbul (V8 butuh `node:inspector`, tidak ada di Bun). `include`
mencakup seluruh `src/` dan `proxy.ts`; exclude hanya client Prisma hasil
generate dan berkas `*.d.ts` (`vitest.config.ts`, alasan per baris).

| Metrik | Baseline | Threshold | Diukur | Tindak lanjut |
|---|---|---|---|---|
| lines | 41,30% | 41 | 2026-11-03 | menuju 80%, issue tindak lanjut |
| functions | 31,85% | 31 | 2026-11-03 | menuju 80%, issue tindak lanjut |
| branches | 37,21% | 37 | 2026-11-03 | menuju 80%, issue tindak lanjut |
| statements | 40,92% | 40 | 2026-11-03 | menuju 80%, issue tindak lanjut |

- Diukur tiga kali di DB uji worktree dengan `bun run test:coverage`; ketiga
  run identik. Threshold = floor baseline dan hanya boleh naik.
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
- Image dibangun sekali. Setelah Playwright lulus, workflow menulis
  `bukti-e2e.json` (revisi `github.sha`, digest build, platform, run id, hasil
  `lulus`). `scripts/promosikan-image.sh` memvalidasi bukti itu terhadap
  identitas invocation — revisi, run id, dan platform dari environment CI,
  bukan dari isi bukti — dan menolak sebelum mutasi Docker apa pun bila bukti
  hilang, rusak, tidak lulus, atau milik revisi/run/platform lain. Registry
  uji hanya loopback HTTP (`127.0.0.1:5000`), container bernama unik per
  invocation, tanpa sudo dan tanpa menulis trust global Docker; cleanup hanya
  menghapus container yang benar-benar dibuat invocation itu. Promosi menyalin
  manifest di sisi registry dan membaca digest tag kandidat maupun tujuan
  langsung dari registry; tag dibuat hanya bila digest sama dengan bukti.
  Tag `menara:ci` bukan identitas. Registry ikut mati dengan runner. Job ini
  tidak memakai secret deploy dan tidak men-deploy produksi. Ini bukan bukti
  job `quality` atau `security` (ADR 0003 workspace).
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
[`features/`](../.claude/skills/verify-menara/features/README.md). Tier
complex dan high-risk menyetir fitur yang disentuh.

- `bun run test:e2e` mengosongkan `test-results/`, termasuk bukti verify.
