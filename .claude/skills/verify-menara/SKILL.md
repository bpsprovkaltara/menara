---
name: verify-menara
description: Jalankan Menara pada port bebas dengan DB uji disposable, setir Playwright Chromium headless, dan simpan bukti di test-results/verify/<feature-id>/. Wajib untuk tier complex/high-risk; bukti hanya boleh dipakai ulang pada revisi, cakupan, dan environment yang sama.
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
scripts/browser-slot.sh bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts            # semua fitur
scripts/browser-slot.sh bunx playwright test -c .claude/skills/verify-menara/playwright.verify.config.ts -g sync-api  # satu fitur
```

Langkah ini menyalakan Chromium, jadi wajib lewat `scripts/browser-slot.sh`
(`TESTING.md` §5e): satu browser slot per mesin, dan sub-agent tidak
menjalankannya. Server yang dinyalakan `launch` bukan browser dan tidak
memegang slot.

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
- `<langkah>.png` (halaman penuh; viewport ditinggikan sementara karena AppShell menggulir di dalam `<main>`) dan `<langkah>.aria.yml` (ARIA snapshot)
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

## Laporan sisa

Sebelum drive, catat bukti otomatis dan pertanyaan yang belum ditutupnya.
Kewajiban verify pada tier complex/high-risk tetap mengikuti aturan aktif
repo dan workspace. Suite otomatis tidak menggantikan drive verify yang
diwajibkan. Bukti drive lama hanya boleh dipakai ulang bila revisi sumber
(termasuk diff lokal), cakupan fitur/skenario, dan environment benar-benar
sama serta artefak aslinya masih dapat diperiksa. Kesamaan nama journey atau
HEAD saja tidak cukup. Bila salah satu berbeda atau tidak diketahui,
jalankan drive yang diwajibkan; bila terhalang, catat sebagai belum diverifikasi.
Laporan memuat empat bagian, berurutan:

1. Bukti otomatis yang sudah menutup klaim perilaku.
2. Pertanyaan sisa: eksplorasi, visual, atau perilaku yang tidak ada di suite.
3. Hasil drive ini, atau identitas bukti drive yang dipakai ulang beserta
   kecocokan revisi, cakupan, dan environment; jika terhalang, tulis alasannya.
4. Klaim yang tetap belum diverifikasi.

Permukaan perubahan membantu memilih skenario di dalam pemeriksaan wajib,
bukan mencabut tingkat minimum verifikasi. Catatan dan artefak sesi tetap
di handoff/bukti lokal, tidak menjadi dependensi dokumentasi yang dilacak git.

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
