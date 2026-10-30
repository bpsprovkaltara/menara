# Testing

Fakta testing Menara. Aturan universal (DB disposable, akun seragam, browser
headless) ada di `TESTING.md` workspace dan tidak disalin di sini.

## Perintah

| Lingkup | Perintah |
|---|---|
| Unit + integrasi | `bun run test` |
| Konkurensi outbox sync | `bun run test:sync:concurrency` |
| Gate coverage sync 80% | `bun run test:sync:coverage` |
| Type-check / lint | `bun run type-check` / `bun run lint` |
| E2E Playwright | `bun run test:e2e` (`E2E_SKIP_BUILD=1` memakai `.next` yang ada) |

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
  bersamaan. Tanpa `TEST_DATABASE_URL`, suite integrasi skip.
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
