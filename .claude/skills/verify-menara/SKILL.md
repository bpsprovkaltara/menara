---
name: verify-menara
description: Jalankan Menara (web UI Next.js kepegawaian + Sync API) pada port bebas dengan DB uji disposable, setir dengan Playwright Chromium headless memakai storage state per peran, dan simpan bukti di test-results/verify/<feature-id>/. Pakai saat harus membuktikan fitur Menara bekerja seperti dipakai pengguna (tier complex/high-risk TESTING.md §6), bukan untuk unit test.
---

# verify-menara

Menyetir Menara seperti pengguna: login per peran, buka halaman, lakukan aksi,
lalu rekam layar, ARIA snapshot, dan efek samping DB. Peta fitur ada di
[`features/README.md`](features/README.md). Perintah test, DB uji, dan akun
uji ada di [`docs/testing.md`](../../../docs/testing.md); skill ini tidak
menyalinnya.

Semua perintah dijalankan dari root checkout (worktree) yang sedang
diverifikasi.

## Prasyarat sekali per checkout

- `bun install --frozen-lockfile` lalu `bun run db:generate`.
- `bunx playwright install chromium` (revisi sesuai `@playwright/test` terpasang).
- `TEST_DATABASE_URL` di `.env.test` checkout ini atau checkout utama
  (`docs/testing.md` → Basis data test). Postgres 16 dan Redis native; tanpa
  Docker.

## Launch

```bash
.claude/skills/verify-menara/scripts/verify.ts launch
# VERIFY_SKIP_BUILD=1 memakai .next yang ada (hanya bila build cocok dengan HEAD)
```

Yang dilakukan, berurutan:

1. Menolak bila state run lama masih hidup (jalankan `doctor` atau `cleanup`).
2. Membuat DB `menara_<slug>_verify_<run-id>_test` dari templat worktree lewat
   `tests/helpers/database-uji.ts` (guard `^[a-z0-9_]+_test$`). Akhiran
   `_verify` memisahkannya dari DB `_e2e` milik `bun run test:e2e`.
3. Seed demo + akun uji (`prisma/seed.ts`, `NODE_ENV=test`).
4. `bun run build`, lalu `bun --bun next start -H 127.0.0.1 -p <port bebas>`
   sebagai grup proses sendiri. `NEXTAUTH_SECRET` dan `INTERNAL_API_KEY` acak
   per launch.
5. Siap bila `/api/health` menjawab `status: ok` **dan** `/login` 200. Baris
   terakhir: `READY http://127.0.0.1:<port> pid=<pid> build=<BUILD_ID>`.

State run (pid, port, URL DB, BUILD_ID, HEAD) di
`.claude/verify-run/state.json`; log server di `.claude/verify-run/server.log`.
Keduanya di-gitignore dan tidak tersentuh `bun run test:e2e`.
State dipublikasikan setelah server siap. Jika startup gagal, launch
membersihkan DB dan proses miliknya; error cleanup dilaporkan bersama error
startup. State run lain tetap dipertahankan.

Satu instance per checkout. Dua worktree boleh menjalankan launch bersamaan
(port dan DB berbeda). Jangan pernah menyetir server yang tidak dimulai
launch checkout ini, termasuk `bun run dev` milik pemilik.

## Doctor

```bash
.claude/skills/verify-menara/scripts/verify.ts doctor   # exit 0 = layak di-drive
```

Baca-saja. Memeriksa: pid hidup; pemegang port ada di grup proses launch;
`.next/BUILD_ID` dan `HEAD` sama dengan saat launch; `/api/health` `ok`; tiap
`e2e/.auth/<akun>.json` menghasilkan sesi akun itu di `/api/auth/session`.
Setelah launch baru, `auth` FAIL itu normal: secret berganti, dan langkah
Drive menyegarkannya. Jalankan doctor dulu setiap kali ada yang janggal.

## Drive

```bash
bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts            # semua fitur
bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts -g sync-api  # satu fitur
```

- Project `setup` memakai ulang `e2e/auth.setup.ts`: login lewat form per akun
  aktif dan menulis `e2e/.auth/<akun>.json` untuk instance ini.
- Project `verify` menjalankan `journeys/<feature-id>.spec.ts` dengan
  `baseURL` dari state run. Chromium headless, retry 0.
- Pegangan: role + accessible name (`getByRole`, `getByLabel`). Pengecualian
  dicatat di Gotchas fitur bersangkutan.
- Fitur baru: tambah `journeys/<feature-id>.spec.ts` dan
  `features/<feature-id>.md`, lalu daftarkan di `features/README.md`.

## Evidence

Tiap journey menulis ke `test-results/verify/<feature-id>/` lewat
`journeys/bukti.ts`:

- `run.json`: fitur, commit, BUILD_ID, URL, waktu.
- `<langkah>.png` (halaman penuh) dan `<langkah>.aria.yml` (ARIA snapshot)
  untuk setiap aksi dan state hasilnya, bukan hanya layar akhir.
- `<langkah>.db.json`: query baca-saja ke DB verify untuk efek samping
  (baris tertulis, kolom berubah) atau pembanding angka di layar.
- Nilai rahasia (API key) disamarkan di PNG dan YAML lewat argumen `rahasia`.

Standar bukti: jalur pengguna nyata (form, tombol, endpoint publik dengan
kredensial yang diterbitkan lewat UI), tanpa endpoint khusus test, tanpa
setter internal, tanpa mock. Bukti folder fitur dihapus di awal journey
fitur itu, jadi isinya selalu dari satu run.

Artefak kegagalan Playwright (trace, video, screenshot) ada di
`test-results/verify/.playwright/`, dikosongkan di awal setiap drive.

## Cleanup

```bash
.claude/skills/verify-menara/scripts/verify.ts cleanup
```

Mengirim SIGTERM (lalu SIGKILL bila perlu) hanya ke grup proses yang dicatat
launch, dan hanya bila pid itu masih pemimpin grupnya. Tidak pernah membunuh
berdasarkan nama proses. Lalu men-drop `menara_<slug>_verify_<run-id>_test` (menolak
nama lain) dan menghapus `state.json`. `server.log` dan seluruh
`test-results/verify/` tetap ada. Jalankan juga setelah run yang gagal.

## Gotchas

- `bun run test:e2e` memakai output per run dan tidak mengosongkan bukti verify.
  Perintah Playwright lain dengan output default `test-results/` masih dapat
  menghapusnya.
- Verify memakai storage state `e2e/.auth/<akun>.json` sendiri; E2E memakai
  subdirektori per run. Secret berbeda per server, jadi selalu biarkan project
  `setup` berjalan (jangan `--no-deps`).
- `.claude/**` tidak ikut `tsc` repo (glob TypeScript melewati folder bertitik)
  tetapi ikut ESLint. Cek perubahan helper dengan:

  ```bash
  bunx eslint .claude/skills/verify-menara --max-warnings 0
  bunx tsc --noEmit --skipLibCheck --strict --module esnext --moduleResolution bundler \
    --target es2022 --esModuleInterop --resolveJsonModule --types node \
    .claude/skills/verify-menara/scripts/verify.ts \
    .claude/skills/verify-menara/playwright.verify.config.ts \
    .claude/skills/verify-menara/journeys/*.ts
  ```
- Node di mesin pemilik bisa berbeda dari `.node-version` (24); Playwright
  berjalan di Node yang ada di PATH.
