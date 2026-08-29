# Plan 012: Replace O(rows×employees) nested scans in RekapSelisih and PetaJabatan with grouped lookups

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/abk/RekapSelisih.ts src/core/use-cases/abk/PetaJabatan.ts`
> If either file changed since this plan was written, compare the "Current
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

Two related use cases in the ABK module each re-scan a full collection
linearly, per-row or per-employee, where a precomputed `Map` grouping would
give O(1) lookups instead:

1. **`RekapSelisih.ts`**: `countSatker(tahun, satkerId, bucket?)` and
   `countFormasi(tahun, formasiId)` each call
   `Object.values(classificationByYear.get(tahun)?.byEmployeeId ?? {}).filter(...)`
   — a full scan over every classified employee in that year. Both are
   invoked repeatedly inside `for (const row of rows)`, where `rows` is one
   row per formasi-per-year (`countSatker` is called 5 times per row, plus
   `countFormasi` once). For N formasi-year rows and M classified
   employees, this is O(N×M) work, recomputed on every call to this use
   case — which is invoked from both the dashboard page and the unit-kerja
   detail page (i.e. on every load of two frequently-visited pages).

2. **`PetaJabatan.ts`**: `classifyEmployees()` builds `assignments` as a
   flat array of every `{assignment, formasi}` pair across the whole
   snapshot, then for every employee does
   `assignments.filter(({assignment}) => assignment.pegawaiId === raw.id)`
   inside `snapshot.pegawai.flatMap(...)` — an O(employees × assignments)
   nested scan where a `Map` keyed by `pegawaiId` would give each employee's
   assignments in O(1).

Neither is urgent at today's headcount (BPS Kaltara — tens of formasi, not
thousands), but both are the textbook shape this kind of scan degrades
non-linearly as the org grows, and the fix is a small, low-risk,
behavior-preserving change: replace repeated linear scans with one
upfront grouping pass.

## Current state

### RekapSelisih.ts (relevant excerpt, confirmed against current code)

```ts
const countSatker = (
  tahun: number,
  satkerId: string,
  bucket?: AbkWorkforceBucket
) =>
  Object.values(classificationByYear.get(tahun)?.byEmployeeId ?? {}).filter(
    (row) => row.satkerId === satkerId && (!bucket || row.bucket === bucket)
  ).length;

const countFormasi = (tahun: number, formasiId: string) =>
  Object.values(classificationByYear.get(tahun)?.byEmployeeId ?? {}).filter(
    (row) => row.bucket === "terpetakan" && row.formasiJabatanId === formasiId
  ).length;

const peta = new Map<string, RekapSelisihBaris>();

for (const row of rows) {
  const satker = row.formasiJabatan.satker;
  const kunci = `${satker.id}::${row.tahun}`;

  const baris =
    peta.get(kunci) ??
    ({
      // ...
      pegawaiAktif: countSatker(row.tahun, satker.id),
      pegawaiTersedia:
        countSatker(row.tahun, satker.id, "terpetakan") +
        countSatker(row.tahun, satker.id, "belumTerpetakan") +
        countSatker(row.tahun, satker.id, "konflik"),
      terpetakanFormasi: countSatker(row.tahun, satker.id, "terpetakan"),
      belumTerpetakan: countSatker(row.tahun, satker.id, "belumTerpetakan"),
      konflik: countSatker(row.tahun, satker.id, "konflik"),
      tugasBelajar: countSatker(row.tahun, satker.id, "tugasBelajar"),
      statusTidakLengkap: countSatker(row.tahun, satker.id, "statusTidakLengkap"),
      // ...
    } satisfies RekapSelisihBaris);

  const existingAktual = countFormasi(row.tahun, row.formasiJabatan.id);
  // ... baris.kebutuhan/existing/etc accumulation, unchanged ...
}
```

`classificationByYear.get(tahun)?.byEmployeeId` is a plain object keyed by
employee id, with each value having (at least) `satkerId`, `bucket`, and
`formasiJabatanId` fields (confirm the exact type by reading
`classifyWorkforceSnapshot`'s return type in `./workforce-snapshot.ts`
before writing the grouping code below).

### PetaJabatan.ts (relevant excerpt, `classifyEmployees`, confirmed against current code)

```ts
function classifyEmployees(
  snapshot: PetaJabatanSnapshot,
  tanggalAcuan: Date
): ClassifiedEmployee[] {
  // ... satkerById, conflictByNip, satkerByKode maps built first ...
  const assignments = snapshot.formasi.flatMap((formasi) =>
    formasi.penugasan.map((assignment) => ({ assignment, formasi }))
  );
  // ... workforce = classifyWorkforceSnapshot(...) using `assignments` mapped, unchanged ...
  // ...
  return snapshot.pegawai.flatMap<ClassifiedEmployee>((raw) => {
    const satker = satkerById.get(raw.unitKerjaId);
    if (!satker) return [];

    const employeeAssignments = assignments
      .filter(({ assignment }) => assignment.pegawaiId === raw.id)   // <-- O(assignments) per employee
      .filter(({ assignment }) => isCurrent(assignment))
      .sort((left, right) => compareAssignment(left.assignment, right.assignment));
    const classification = workforce.byEmployeeId[raw.id];
    // ... uses employeeAssignments and classification below, unchanged ...
  });
}
```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including any existing tests for RekapSelisih/PetaJabatan |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/core/use-cases/abk/RekapSelisih.ts`
- `src/core/use-cases/abk/PetaJabatan.ts`
- Any existing test file for either use case (find via `grep -rl
  "RekapSelisih\|PetaJabatan" tests/`) — only if the refactor requires
  updating a fixture's shape; do not weaken any existing assertion.

**Out of scope** (do NOT touch, even though they look related):
- `workforce-snapshot.ts` / `classifyWorkforceSnapshot` — not modified;
  this plan only changes how its *output* is queried afterward, not how
  it's computed.
- `buildFullMap` / `filterMap` in `PetaJabatan.ts` (the org-wide-vs-one-satker
  map construction) — a separate, larger finding (whether to compute the
  full map lazily per-satker) that this plan does NOT attempt; this plan
  only fixes the specific per-employee assignment lookup inside
  `classifyEmployees`, which runs regardless of how much of the map is
  ultimately rendered.
- Any UI/page consuming either use case's output — the output shape is
  unchanged, only how it's computed internally.

## Git workflow

- Branch: `advisor/012-fix-nested-scans-rekap-peta-jabatan`
- Commit message style: conventional commits (e.g. `perf(abk): replace linear scans in RekapSelisih/PetaJabatan with grouped lookups`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Fix `RekapSelisih.ts` — group classifications once per year

Replace the `countSatker`/`countFormasi` closures with a precomputed
grouping, built once right after `classificationByYear` is constructed:

```ts
// Precompute per-year: satkerId -> bucket -> count, and formasiId -> count
// (terpetakan only), so the per-row loop below is O(1) lookups instead of
// re-scanning every classified employee per row.
interface YearAggregates {
  bySatkerBucket: Map<string, number>;   // key: `${satkerId}::${bucket}`
  byFormasi: Map<string, number>;        // key: formasiId, terpetakan only
}

const aggregatesByYear = new Map<number, YearAggregates>();
for (const [tahun, classification] of classificationByYear) {
  const bySatkerBucket = new Map<string, number>();
  const byFormasi = new Map<string, number>();
  for (const row of Object.values(classification.byEmployeeId)) {
    const bucketKey = `${row.satkerId}::${row.bucket}`;
    bySatkerBucket.set(bucketKey, (bySatkerBucket.get(bucketKey) ?? 0) + 1);
    if (row.bucket === "terpetakan" && row.formasiJabatanId) {
      byFormasi.set(row.formasiJabatanId, (byFormasi.get(row.formasiJabatanId) ?? 0) + 1);
    }
  }
  aggregatesByYear.set(tahun, { bySatkerBucket, byFormasi });
}

const countSatker = (tahun: number, satkerId: string, bucket?: AbkWorkforceBucket) => {
  const aggregates = aggregatesByYear.get(tahun);
  if (!aggregates) return 0;
  if (bucket) return aggregates.bySatkerBucket.get(`${satkerId}::${bucket}`) ?? 0;
  // No bucket filter: sum every bucket for this satkerId.
  let total = 0;
  for (const [key, count] of aggregates.bySatkerBucket) {
    if (key.startsWith(`${satkerId}::`)) total += count;
  }
  return total;
};

const countFormasi = (tahun: number, formasiId: string) =>
  aggregatesByYear.get(tahun)?.byFormasi.get(formasiId) ?? 0;
```

Note: the no-`bucket`-filter branch of `countSatker` (used for
`pegawaiAktif`) still does a linear scan, but now over `bySatkerBucket`'s
entries (bounded by the number of distinct satker×bucket combinations, not
by employee count) — this is a much smaller collection. If you want to
eliminate this scan too, add a second aggregate map keyed by `satkerId`
alone (summed across all buckets) alongside `bySatkerBucket` — do this if
it's not meaningfully more code, but the primary fix (removing the O(M)
per-call employee scan) is what matters most.

Keep the `for (const row of rows)` loop and everything inside it
(the `peta.get(kunci) ?? {...}` construction, the `baris.kebutuhan +=`
accumulation, etc.) exactly as it is — only the `countSatker`/`countFormasi`
implementations change, not their call sites or return values.

**Verify**: `pnpm type-check` → exit 0.

### Step 2: Fix `PetaJabatan.ts` — group assignments by pegawaiId once

Replace the flat `assignments` array's per-employee `.filter()` with a
precomputed grouping:

```diff
  const assignments = snapshot.formasi.flatMap((formasi) =>
    formasi.penugasan.map((assignment) => ({ assignment, formasi }))
  );
+ const assignmentsByPegawaiId = new Map<string, typeof assignments>();
+ for (const entry of assignments) {
+   const list = assignmentsByPegawaiId.get(entry.assignment.pegawaiId) ?? [];
+   list.push(entry);
+   assignmentsByPegawaiId.set(entry.assignment.pegawaiId, list);
+ }
```

(`typeof assignments` here is the array type — if this doesn't infer
cleanly, name the element type explicitly by extracting it from the
`assignments` construction above, e.g. via
`Array<(typeof assignments)[number]>` or a named type alias — whichever
reads more clearly in this file's existing style.)

Then in the per-employee `flatMap`:

```diff
    const employeeAssignments = assignments
-     .filter(({ assignment }) => assignment.pegawaiId === raw.id)
+     (assignmentsByPegawaiId.get(raw.id) ?? [])
      .filter(({ assignment }) => isCurrent(assignment))
      .sort((left, right) => compareAssignment(left.assignment, right.assignment));
```

(Adjust the exact syntax so the chain reads correctly — replace
`assignments.filter(...)` with `(assignmentsByPegawaiId.get(raw.id) ??
[]).filter(...)`, keeping the subsequent `.filter(isCurrent)` and `.sort(...)`
calls unchanged.)

Do not touch how `workforce` (the `classifyWorkforceSnapshot` call) is
constructed — it already maps over `assignments` once, upfront, which is
fine; only the per-employee lookup inside the `flatMap` changes.

**Verify**: `pnpm type-check` → exit 0.

### Step 3: Confirm output is unchanged

**Verify**: `pnpm test -- rekap-selisih` (or whatever the existing test
file is named — find via `grep -rl RekapSelisih tests/`) → passes with
identical output to before.

**Verify**: `pnpm test -- peta-jabatan` (find via `grep -rl PetaJabatan
tests/`) → passes with identical output to before.

If no existing test covers either use case, write a characterization test
first for whichever is missing (call the use case against a small fixed
fixture — a handful of satker/formasi/pegawai/penugasan across 2 years for
`RekapSelisih`, or a small snapshot for `PetaJabatan` — assert the exact
output), confirm it passes against the ORIGINAL code, then apply Steps 1-2
and confirm it still passes.

## Test plan

- Existing tests for `RekapSelisih` and `PetaJabatan` (if present) must
  pass unchanged — same output for the same input, only the internal
  computation path changes.
- If either use case has no existing test, add one characterization test
  per missing use case before refactoring (as described in Step 3),
  confirming it passes both before and after the change.
- Verification: `pnpm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0
- [ ] `pnpm lint` exits 0
- [ ] `grep -n "Object.values(classificationByYear" src/core/use-cases/abk/RekapSelisih.ts` returns no matches inside `countSatker`/`countFormasi` (confirms the per-call full scan was replaced)
- [ ] `grep -n "assignments$$$$.filter((\{ assignment \}) => assignment.pegawaiId === raw.id)" src/core/use-cases/abk/PetaJabatan.ts` returns no matches (confirms the per-employee scan was replaced) — adjust the grep pattern to match the actual pre-change line if it differs slightly, the point is confirming the flat-array filter is gone
- [ ] Any existing tests for both use cases pass with unchanged output
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `classifyWorkforceSnapshot`'s return type (`byEmployeeId`'s value shape)
  doesn't have `satkerId`, `bucket`, and `formasiJabatanId` fields as
  assumed — read the actual type in `workforce-snapshot.ts` and adjust the
  grouping keys to match; if the fields needed don't exist at all, report
  this rather than guessing at a workaround.
- Either refactor produces a different result than the original code on
  the existing test fixtures — do not adjust the test to match the new
  (wrong) output; find and fix the discrepancy in the grouping logic, or
  report it if you can't determine the cause.
- The `typeof assignments` type alias approach in Step 2 doesn't compile
  cleanly — try an explicit type extraction instead before falling back to
  `any`; report if neither works cleanly.

## Maintenance notes

- If `RekapSelisih.ts` or `PetaJabatan.ts` gain new bucket types or
  grouping dimensions in the future, extend the aggregate `Map` structures
  built in Step 1/Step 2 rather than reverting to inline
  `Object.values(...).filter(...)` scans — that would silently reintroduce
  this exact performance issue.
- `PetaJabatan.ts`'s `buildFullMap` (constructing the full org-wide map
  before filtering to one satker in `filterMap`) is a separate, larger
  finding not addressed by this plan — a future plan could investigate
  computing `buildFullMap` lazily per-satker when `lintasSatker`/`allSatker`
  aren't requested, now that the per-employee assignment lookup fixed here
  is no longer the dominant cost in that path.
