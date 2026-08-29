# Plan 008: Stop ProyeksiPerencanaan from re-fetching the whole org roster once per projection year

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/abk/ProyeksiPerencanaan.ts src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts src/core/repositories/IPetaJabatanRepository.ts`
> If any of these changed since this plan was written, compare the "Current
> state" excerpts below against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`ProyeksiPerencanaan.execute()` loops over each projection year and calls
`this.petaRepo.loadSnapshot(tahun)` sequentially (awaited inside the loop).
`loadSnapshot(tahun)` itself queries `unitKerja`, `formasiJabatan`,
`pegawai` (all active employees org-wide), `jenjangJabatan`, and
`penugasanJabatan` (all assignments, unfiltered) in full, every single call
— only the `kebutuhanPegawai` query inside it is actually filtered by
`tahun`. Everything else returned by `loadSnapshot` is identical across
years.

With a 5-year projection window (the typical case for this page), that's 5×
the necessary database round trips and in-memory mapping work for data that
doesn't change between years — org structure, formasi, active employees,
jenjang, and current assignments are the same snapshot regardless of which
projection year you're computing for. This page (`/perencanaan/proyeksi`) is
one of the primary planning views admins use.

## Current state

- `src/core/use-cases/abk/ProyeksiPerencanaan.ts` — read the full file
  yourself before starting (it's large); the relevant loop (confirmed
  around lines 211-274):
  ```ts
  for (const tahun of tahunKolom) {
    const snapshot = await this.petaRepo.loadSnapshot(tahun);
    // ... uses snapshot.unitKerja, snapshot.formasiJabatan, snapshot.pegawai,
    //     snapshot.jenjangJabatan, snapshot.penugasanJabatan, AND
    //     snapshot.kebutuhanPegawai (the only year-varying part) ...
  }
  ```
- `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts`
  — `loadSnapshot(tahun)` (lines ~30-95): issues 5 queries — `unitKerja`,
  `formasiJabatan`, `pegawai`, `jenjangJabatan` are all unfiltered by
  `tahun`; only the `kebutuhanPegawai` query (lines ~80-83) actually filters
  `where: { tahun }`.
- `src/core/repositories/IPetaJabatanRepository.ts` — read this file first;
  it currently declares one method, `loadSnapshot(tahun: number):
  Promise<PetaJabatanSnapshot>` (confirm the exact return type name by
  reading the file — this plan references it as `PetaJabatanSnapshot` but
  verify against the actual export).
- This same `loadSnapshot` / `PrismaPetaJabatanRepository` is also used by
  `src/core/use-cases/abk/PetaJabatan.ts` (a different use case, for the
  single-year "peta jabatan" org-chart view) — **do not change
  `loadSnapshot`'s existing single-year contract or behavior**, since
  `PetaJabatan.ts` calls it correctly for its own single-year use. This
  plan adds a new, separate repository method for the multi-year caller
  instead of changing the existing one.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including any existing ProyeksiPerencanaan tests |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/core/repositories/IPetaJabatanRepository.ts` (add two new method
  signatures)
- `src/infrastructure/database/repositories/PrismaPetaJabatanRepository.ts`
  (implement them)
- `src/core/use-cases/abk/ProyeksiPerencanaan.ts` (call the new methods
  instead of `loadSnapshot` in a loop)
- Existing test file(s) covering `ProyeksiPerencanaan` — check
  `tests/` for a file referencing this use case; update its fake repository
  to implement the two new interface methods (do not delete or weaken any
  existing assertions).

**Out of scope** (do NOT touch, even though they look related):
- `loadSnapshot`'s existing signature/behavior — `PetaJabatan.ts` depends on
  it as-is for its single-year use case; do not change what it returns or
  how it queries.
- `src/core/use-cases/abk/PetaJabatan.ts` — not modified by this plan (its
  own nested-scan issue, if any, is a separate finding, not part of this
  plan's scope).
- The UI/page consuming `ProyeksiPerencanaan`'s output — its output shape
  does not change, only how the data is fetched internally.

## Git workflow

- Branch: `advisor/008-optimize-proyeksi-perencanaan-refetch`
- Commit message style: conventional commits (e.g. `perf(abk): fetch year-invariant proyeksi data once instead of per year`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Read `loadSnapshot` and `ProyeksiPerencanaan.execute()` in full

Confirm exactly which fields of the returned snapshot vary by `tahun` (only
`kebutuhanPegawai`, per the audit) and which don't (`unitKerja`,
`formasiJabatan`, `pegawai`, `jenjangJabatan`, `penugasanJabatan`). Re-verify
this against the live code — do not assume the audit's claim is still
accurate without checking.

**Verify**: You can list, with file:line, every field `ProyeksiPerencanaan`
reads from the snapshot inside its per-year loop, and mark each as
year-invariant or year-varying.

### Step 2: Add two new repository methods

In `IPetaJabatanRepository.ts`, add:

```ts
/** Bagian snapshot yang sama untuk semua tahun proyeksi — satker, formasi,
 * pegawai aktif, jenjang, penugasan saat ini. Dipanggil sekali, dipakai
 * ulang lintas tahun. */
loadBaseline(): Promise<PetaJabatanBaseline>;

/** Bagian snapshot yang bervariasi per tahun — kebutuhan pegawai. */
loadKebutuhanForYear(tahun: number): Promise<KebutuhanPegawaiSnapshot>;
```
(Name the two new types `PetaJabatanBaseline` and `KebutuhanPegawaiSnapshot`
by extracting them from the existing `PetaJabatanSnapshot` type — split it
into the year-invariant part and the year-varying part, based on what you
confirmed in Step 1. Do not invent new fields; this is a pure decomposition
of the existing return shape.)

In `PrismaPetaJabatanRepository.ts`, implement both methods by extracting
the relevant queries out of the existing `loadSnapshot` body — `loadBaseline`
gets the `unitKerja`/`formasiJabatan`/`pegawai`/`jenjangJabatan`/
`penugasanJabatan` queries (verbatim, unchanged), `loadKebutuhanForYear`
gets the `kebutuhanPegawai` query. Keep `loadSnapshot` itself working
exactly as before (it can now internally call both new methods and merge
the results, to avoid duplicating the query logic twice — but its external
behavior and return type must not change, since `PetaJabatan.ts` depends on
it).

**Verify**: `pnpm type-check` → exit 0.

### Step 3: Update ProyeksiPerencanaan to fetch baseline once, kebutuhan per year in parallel

```diff
- for (const tahun of tahunKolom) {
-   const snapshot = await this.petaRepo.loadSnapshot(tahun);
-   // ... use snapshot.unitKerja, snapshot.pegawai, etc, and snapshot.kebutuhanPegawai ...
- }
+ const baseline = await this.petaRepo.loadBaseline();
+ const kebutuhanByTahun = await Promise.all(
+   tahunKolom.map((tahun) => this.petaRepo.loadKebutuhanForYear(tahun))
+ );
+ for (const [index, tahun] of tahunKolom.entries()) {
+   const kebutuhan = kebutuhanByTahun[index];
+   // ... use baseline.unitKerja, baseline.pegawai, etc (same as before), and kebutuhan (same shape as before) ...
+ }
```

(Adjust the exact destructuring to match however the loop body currently
reads from `snapshot` — the goal is: same per-iteration logic, but reading
year-invariant fields from `baseline` computed once, and year-varying
fields from the parallel-fetched `kebutuhanByTahun[index]`.)

**Verify**: `pnpm type-check` → exit 0.

### Step 4: Confirm output is unchanged

**Verify**: `pnpm test -- proyeksi` (or whatever the existing test file for
`ProyeksiPerencanaan` is named — find it via `grep -rl ProyeksiPerencanaan
tests/`) → all existing assertions still pass, confirming the refactor
didn't change the use case's output shape or values, only how the data is
fetched.

If no existing test file covers `ProyeksiPerencanaan`, write one
characterization test first (call `execute()` against a fake repository
returning fixed baseline/kebutuhan data for 2-3 years, assert the shape of
the result), confirm it passes against the ORIGINAL code (before Steps 2-3),
then apply the refactor and confirm it still passes — this proves the
refactor is behavior-preserving. Follow `tests/kepala-satker.test.ts`'s
fake-repository pattern.

## Test plan

- If an existing test for `ProyeksiPerencanaan` exists: it must pass
  unchanged after this refactor (same output for the same fake-repo inputs).
- If none exists: add one characterization test (as described in Step 4)
  before making the change, confirm it passes both before and after the
  refactor.
- Verification: `pnpm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0
- [ ] `pnpm lint` exits 0
- [ ] `grep -n "loadSnapshot(tahun)" src/core/use-cases/abk/ProyeksiPerencanaan.ts` inside the per-year loop returns no matches (confirms the loop no longer calls the full snapshot per year)
- [ ] `PetaJabatan.ts`'s existing tests (if any) still pass unchanged (confirms `loadSnapshot`'s external contract wasn't broken)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Any field you believed was year-invariant in Step 1 turns out to actually
  vary by `tahun` on closer reading (e.g. `pegawai` filtered by
  hire-date-before-tahun, or similar) — this would mean the optimization is
  invalid as designed; report the actual per-field variance you found
  instead of forcing the split.
- `PetaJabatan.ts`'s use of `loadSnapshot` breaks after this refactor —
  its contract must remain byte-for-byte identical; if that's not possible
  while also adding the two new methods cleanly, report the conflict rather
  than changing `PetaJabatan.ts`'s behavior.
- No existing test can be found for `ProyeksiPerencanaan` AND you're unable
  to construct a fake repository satisfying `IPetaJabatanRepository`'s full
  interface (e.g. it has many other methods this use case doesn't call) —
  report what's blocking the characterization test rather than skipping it.

## Maintenance notes

- If a future change adds more year-varying fields to the projection
  (beyond `kebutuhanPegawai`), add them to `KebutuhanPegawaiSnapshot` /
  `loadKebutuhanForYear`, not back into a per-year full-snapshot call —
  that would silently reintroduce this exact performance regression.
- `loadSnapshot` now internally composes `loadBaseline` +
  `loadKebutuhanForYear` for its own single-year case — if a future
  refactor removes `loadSnapshot` entirely in favor of always calling the
  two split methods directly, `PetaJabatan.ts` would need to be updated to
  call `loadBaseline()` + `loadKebutuhanForYear(singleYear)` itself; that's
  a separate, larger change, not part of this plan.
