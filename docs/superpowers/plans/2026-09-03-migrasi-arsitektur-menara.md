# Rencana Implementasi — Migrasi Arsitektur Menara

> **Untuk agentic workers:** gunakan superpowers:subagent-driven-development atau
> executing-plans per task. Checkbox untuk tracking.
> **Spec:** `../../docs/MIGRASI-ARSITEKTUR-NEXTJS.md` (Bagian 1–2 umum, 3.4 menara).
> Keputusan pemilik 2026-09-03: menara dieksekusi lebih dulu (menyisipkan diri
> sebelum sigura/kinara), allowlist dipisah 4 pasang.

**Goal:** Menara mencapai tahap 2 (bentuk kanonik + pagar ESLint menyala di CI)
lalu tahap 3 berjalan sampai `core/` bebas Prisma dan `src/app` bebas impor
prisma langsung.

**Arsitektur:** `app/`, `presentation/` → `application/composition` → `core/`;
`infrastructure/` → `core/`. Pagar via `@typescript-eslint/no-restricted-imports`
+ allowlist menyusut.

**Verifikasi:** `pnpm lint` · `pnpm type-check` · `pnpm test` · `pnpm build`.
Satu tahap satu PR per sesi. Nol commit/push tanpa perintah eksplisit pemilik.

## Audit aktual (2026-09-03, main @ 288fa20) — drift vs dokumen migrasi

| Klaim dokumen | Realitas | Dampak |
|---|---|---|
| core/ impor tipe Prisma 80 titik (33 model + 31 enum) | 70 baris `@/generated/prisma/client` (69 file) + 10 enum + 4 file core→`@/infrastructure` (`KesehatanDataPegawai`, 3 use case tim-kerja) | Allowlist lebih besar |
| 9 route menyentuh prisma | **42 file** `src/app`: 30 `page.tsx` + `account-actions.ts` + `actions/auth.ts` + 10 route/service API | Track B lebih besar; audit dokumen melewatkan halaman |
| `core/use-cases/` 181 file flat | Sudah per-fitur (26 folder) | Tahap 1 lebih kecil |
| 4 file >600 baris | `SyncPegawaiFromExcel.ts` 1028, `kenaikan-pangkat/pegawai/[id]/page.tsx` 711, `pohon-unit-kerja-view.tsx` 638, `abk/PetaJabatan.ts` 636 | Cocok |
| 5 file self-fetch | 4: `ak-bulanan-form.tsx`, `skenario-simulasi.tsx`, `usulan-actions.tsx`, `notification-bell.tsx` | — |
| Tahap 0 nihil | CI tanpa job `next build` | Task 0 |

Baseline pra-eksekusi: type-check ✓, lint ✓ (0 error, 158 warning), test ✓
(791 lulus, 3 skip), build ✓.

## Global Constraints

- Tahap 1 = nol perubahan logika; gerbang `tsc --noEmit` + `pnpm test` + `pnpm build`.
- Allowlist hanya menyusut; entri tambahan tanpa menaikkan MAX = lint gagal di
  load config (sebelum satu file pun dilint).
- Enum `@/generated/prisma/enums` di `core/` hanya `import type`
  (`allowTypeImports: true`) — keputusan Bagian 3.4, jangan diduplikasi.
- `app/api/v1/import/*/_service.ts` dan `app/api/sync/v1/**` = orkestrasi yang
  diakui AGENTS.md menara → `API_ORCHESTRATION_ALLOWLIST` permanen, tidak wajib
  menyusut, tidak pernah boleh bertambah.
- Tipe domain = interface manual di `core/entities/` — bukan turunan Zod/Prisma.
- 2 file untracked di `docs/superpowers/specs/` milik sesi lain — jangan disentuh.

## Task 0 — CI: tambah step build (tahap 0)

Modify `.github/workflows/ci.yml`: step `pnpm build` setelah sync coverage gate.
Gerbang: `pnpm build` hijau lokal.

## Task 1 — Pemindahan folder (tahap 1, satu PR, nol logika)

- `src/components/{charts,forms,import,layout,ui,RoleGuard.tsx}` → `src/presentation/components/…`
- `src/components/providers.tsx` → `src/presentation/providers/providers.tsx`
- `src/shared/hooks/**` → `src/presentation/hooks/**`
- Rewrite `@/components/` (107 file), `@/shared/hooks` (10 file), providers
  (layout), plus impor relatif menyeberang batas bila ada; tests ikut (1 file).
- Gerbang: type-check → test → build → smoke dev (login, satu daftar, satu mutasi).

## Task 2 — Pagar ESLint + allowlist (tahap 2, satu PR)

Salin `eslint.config.mjs` + `eslint.legacy-allowlist.mjs` dari suaraku, sesuaikan:

- Aturan core: larang eksplisit `@/generated/prisma/client`,
  `@/generated/prisma/models/**`, `@/generated/prisma/internal/**`,
  `**/infrastructure/**`, `**/application/**`, `**/presentation/**`,
  `**/interface-adapters/**`, `FRAMEWORK_MODULES`; pola terpisah
  `@/generated/prisma/enums` `allowTypeImports: true`.
- Pola server action: `src/app/actions/**/*.{ts,tsx}`, `src/**/*-actions.{ts,tsx}`,
  `src/**/*.actions.{ts,tsx}`.
- `globalIgnores`: `src/generated/**`, `.claude/worktrees/**` (tanpa `ui_kits/**`).
- Allowlist 4 pasang (generate ulang saat eksekusi):
  - `CORE_LAYER_ALLOWLIST` ≈ 73 (69 prisma-client + 4 infra) — wajib menyusut.
  - `APP_DB_ALLOWLIST` ≈ 32 (halaman + actions non-API) — wajib turun ke 0.
  - `API_ORCHESTRATION_ALLOWLIST` ≈ 10 — permanen.
  - `SIZE_ALLOWLIST` = pelanggar `max-lines` aktual — wajib menyusut.
- Gerbang: `pnpm lint` hijau; tambah entri palsu → merah → hapus; type-check + test hijau.

## Task 3 — Track A: putus core/ dari Prisma (tahap 3, satu PR per agregat)

Urutan: pegawai → jabatan → ABK → PAK → kenaikan pangkat → ekor panjang
(tim-kerja, usulan-kp, mutasi, rencana-penugasan, skenario-proyeksi,
rekomendasi, dst.). Templat per PR:

1. Tipe domain `core/entities/<agregat>.ts` (interface manual).
2. `infrastructure/database/mappers/<agregat>.ts` + test mapper (fixture row → domain).
3. Ganti impor di `core/` agregat itu, hapus entri allowlist, turunkan
   `CORE_LAYER_MAX`.
4. Gerbang: test + type-check + lint.
5. Jalur pegawai: pecah `SyncPegawaiFromExcel.ts` (1028) — parsing workbook ke
   `infrastructure/`; bereskan 4 file core→infra.

## Task 4 — Track B: halaman & action lewat composition (tahap 3, satu PR per domain)

- 32 file non-API berhenti mengimpor prisma client → composition. 21 halaman
  dual-jalur tinggal hapus jalur prisma. Domain per PR: kepegawaian →
  kenaikan-pangkat → perencanaan → kepala → mutasi → sistem. `APP_DB_MAX` turun
  tiap PR; smoke rute yang diubah.
- 10 route orkestrasi tetap di `API_ORCHESTRATION_ALLOWLIST` (AGENTS.md menara).
- 4 file self-fetch → Server Component via composition; `notification-bell.tsx`
  dievaluasi per kriteria "kebutuhan klien sejati" (Bagian 1.3).

## Task 5 — Dokumen (tahap 4)

- `docs/refactor/ARCHITECTURE.md` (kerangka suaraku + pengecualian menara).
- Update `AGENTS.md`: tabel lapisan, rujukan `src/components/*`, tabel skill
  routing (`impeccable`), rujukan ARCHITECTURE.md + mekanisme allowlist.

Tahap 5 (jaring tes) dilewati — menara punya 88 file tes.
