# Plan 010: Parallelize independent data fetches on the rencana/[periodeId] detail page

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- "src/app/(dashboard)/perencanaan/rencana/[periodeId]/page.tsx"`
> If this file changed since this plan was written, compare the "Current
> state" excerpt below against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`PeriodePerencanaanDetailPage` (the server component behind one of the two
most-visited perencanaan pages) awaits five independent data sources one
after another even though several of them have no data dependency on each
other:

```
line 51  session        = await requirePageRole([...])
line 58  scope          = await resolveUnitScopeForSession(session)   // depends on session
line 60  { periodeId }  = await params
line 61  periodeResult  = await resolveFindPeriodePerencanaanUseCase().execute(periodeId)
line 71  allPeriodes    = await resolveListPeriodePerencanaanUseCase().execute()
line 72  { active }     = await resolveEnsurePeriodePerencanaanUseCase().execute()
line 87  sp             = await searchParams
line 129 satkerUnits    = await prisma.unitKerja.findMany(...)         // depends on scope + sp
```

`periodeResult`, `allPeriodes`, and the `Ensure...` call have no data
dependency on `session`, `scope`, or each other — confirmed by reading the
code (none of the three reads any variable produced by the others). `params`
and `searchParams` are independent Promises with no dependency on anything.
Only `scope` (needs `session`) and `satkerUnits` (needs `scope` and the
`satkerId` query param from `sp`) have real dependencies that force
sequencing. Today's code pays 4-5 full network+query round trips serially
before rendering; this plan collapses the independent ones into two
`Promise.all` batches, cutting the critical path to roughly 3 round trips
instead of ~6.

## Current state

`"src/app/(dashboard)/perencanaan/rencana/[periodeId]/page.tsx"`, lines
51-141 (the relevant excerpt; read the full file yourself before editing —
it's ~340 lines and this plan only touches the setup section):

```tsx
const session = await requirePageRole([
  AppRole.SUPER_ADMIN,
  AppRole.ADMIN,
  AppRole.KEPALA,
]);
const canWrite =
  session.user.role === AppRole.SUPER_ADMIN || session.user.role === AppRole.ADMIN;
const scope = await resolveUnitScopeForSession(session);

const { periodeId } = await params;
const periodeResult = await resolveFindPeriodePerencanaanUseCase().execute(periodeId);
if (!periodeResult.ok) notFound();
const periode = periodeResult.value;
const periodeFinalized = periode.finalisasiPada !== null;
const labelPeriode = `Tahun ${periode.tahun} Semester ${periode.semester}`;

// Daftar seluruh periode + id periode aktif untuk tab switcher. ...
const allPeriodes = unwrap(await resolveListPeriodePerencanaanUseCase().execute());
const { active: periodeAktif } = unwrap(
  await resolveEnsurePeriodePerencanaanUseCase().execute()
);
const periodeTabs = allPeriodes.map((p) => ({ /* ... */ }));
const statusPeriode = periodeFinalized
  ? "final"
  : periode.id === periodeAktif.id
    ? "aktif"
    : "berikutnya";

const sp = await searchParams;
const search = pickStr(sp.search);
const satkerIdFilter = pickStr(sp.satkerId) ?? null;
// ... more sp-derived filters ...

if (scope !== null && scope.length === 0) {
  return ( /* empty-state JSX, unchanged */ );
}

const satkerIds = /* derived from scope + satkerIdFilter, unchanged */;

const satkerUnits = await (scope !== null
  ? prisma.unitKerja.findMany({ where: { id: { in: scope }, deletedAt: null }, /* ... */ })
  : prisma.unitKerja.findMany({ where: { deletedAt: null, kodeBps: { not: null } }, /* ... */ }));
```

- `resolveFindPeriodePerencanaanUseCase`, `resolveListPeriodePerencanaanUseCase`,
  `resolveEnsurePeriodePerencanaanUseCase` are all imported from
  `@/application/composition/periode-perencanaan` (already imported at the
  top of the file).
- `unwrap` is imported from `@/interface-adapters/http/unwrap` (already
  imported).
- The empty-scope early return (`scope !== null && scope.length === 0`)
  must still short-circuit BEFORE `satkerUnits` is fetched — it already
  does (it's after the `sp` parsing), and this plan does not change that
  ordering, only which of the earlier fetches run concurrently.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass (no test currently exercises this page directly, per the drift check — if one is found, it must still pass) |
| Lint | `pnpm lint` | exit 0 |
| Dev server smoke check | `pnpm dev` then visit `/perencanaan/rencana/<a-real-periodeId>` | page renders identically to before (see Step 3) |

## Scope

**In scope** (the only file you should modify):
- `"src/app/(dashboard)/perencanaan/rencana/[periodeId]/page.tsx"`

**Out of scope** (do NOT touch, even though they look related):
- `"src/app/(dashboard)/perencanaan/rencana/page.tsx"` (the index/redirect
  page) — it has its own separate call to
  `resolveEnsurePeriodePerencanaanUseCase().execute()`; whether that
  duplicate call should be removed is a separate finding (not part of this
  plan — this plan only reduces sequential-await latency on the detail
  page, it does not deduplicate the double-ensure-call across the two
  pages).
- `EnsurePeriodePerencanaanAktifDanBerikutnya.ts` itself — not modified;
  this plan changes when/how it's awaited on this one page, not its
  internal behavior.
- The empty-scope-state JSX, the `satkerIds` derivation logic, and
  everything from `satkerUnits` onward in the file — unchanged, only the
  fetch batching above it changes.

## Git workflow

- Branch: `advisor/010-parallelize-rencana-page-fetches`
- Commit message style: conventional commits (e.g. `perf(perencanaan): parallelize independent fetches on rencana detail page`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Batch session + params + searchParams

```diff
- const session = await requirePageRole([
-   AppRole.SUPER_ADMIN,
-   AppRole.ADMIN,
-   AppRole.KEPALA,
- ]);
- const canWrite =
-   session.user.role === AppRole.SUPER_ADMIN || session.user.role === AppRole.ADMIN;
- const scope = await resolveUnitScopeForSession(session);
-
- const { periodeId } = await params;
+ const [session, { periodeId }, sp] = await Promise.all([
+   requirePageRole([AppRole.SUPER_ADMIN, AppRole.ADMIN, AppRole.KEPALA]),
+   params,
+   searchParams,
+ ]);
+ const canWrite =
+   session.user.role === AppRole.SUPER_ADMIN || session.user.role === AppRole.ADMIN;
```

Note: `sp` is now resolved here, earlier than its original position at
line 87 — move the `search`/`satkerIdFilter`/`page`/`jabatanFilter`/
`jenisRencanaFilter` derivation lines (originally right after `const sp =
await searchParams;`) to immediately follow this block, so they're
computed once `sp` is available, before they're needed later. Do not
change what they compute, only where they're positioned in the file.

**Verify**: `pnpm type-check` → exit 0 (this step alone should already
compile, since `sp`'s derived variables are just moved, not changed).

### Step 2: Batch scope + periodeResult + allPeriodes + ensure

```diff
- const periodeResult = await resolveFindPeriodePerencanaanUseCase().execute(periodeId);
+ const [scope, periodeResult, allPeriodes, ensureResult] = await Promise.all([
+   resolveUnitScopeForSession(session),
+   resolveFindPeriodePerencanaanUseCase().execute(periodeId),
+   resolveListPeriodePerencanaanUseCase().execute().then(unwrap),
+   resolveEnsurePeriodePerencanaanUseCase().execute().then(unwrap),
+ ]);
  if (!periodeResult.ok) notFound();
  const periode = periodeResult.value;
  const periodeFinalized = periode.finalisasiPada !== null;
  const labelPeriode = `Tahun ${periode.tahun} Semester ${periode.semester}`;

- const allPeriodes = unwrap(await resolveListPeriodePerencanaanUseCase().execute());
- const { active: periodeAktif } = unwrap(
-   await resolveEnsurePeriodePerencanaanUseCase().execute()
- );
+ const { active: periodeAktif } = ensureResult;
  const periodeTabs = allPeriodes.map((p) => ({ /* unchanged */ }));
  const statusPeriode = periodeFinalized
    ? "final"
    : periode.id === periodeAktif.id
      ? "aktif"
      : "berikutnya";
```

Note: `resolveUnitScopeForSession(session)` moves from immediately after
`session` (Step 1's old position) into this second `Promise.all` batch —
it still depends only on `session`, which is already resolved by this
point (from Step 1), so it's safe to run concurrently with the other three
here.

**Verify**: `pnpm type-check` → exit 0. Read the full function afterward to
confirm `scope`, `periodeResult`, `allPeriodes`, and `periodeAktif` are all
still used correctly by the code below this point (the empty-scope check,
`satkerIds` derivation, and `satkerUnits` fetch) — none of their usages
below this point should need to change, only where they're computed.

### Step 3: Manual smoke check

Since no existing test covers this page directly (confirm via `grep -rl
"rencana/\[periodeId\]\|PeriodePerencanaanDetailPage" tests/` — if this
turns up a test, it must pass; if not, proceed to a manual check), start
the dev server and visually confirm the page still renders correctly for
at least: a periode with `scope === null` (SUPER_ADMIN/ADMIN session), a
KEPALA session with a non-empty scope, and a KEPALA session with an empty
scope (confirms the empty-state branch still triggers correctly and still
runs strictly after the batched fetches, not before).

**Verify**: `pnpm dev`, visit `/perencanaan/rencana/<a-real-periodeId>` for
each of the three cases above — page content (period label, tabs, table)
is identical to before this change.

## Test plan

- No new automated test is required — this is a pure reordering of
  already-awaited independent fetches with no change to what data is
  fetched or how it's used afterward.
- If `grep -rl "PeriodePerencanaanDetailPage"` (or similar) finds an
  existing test for this page, it must pass unchanged after this refactor
  — treat any failure there as a signal the reordering broke an implicit
  ordering assumption, and report it (see STOP conditions) rather than
  reordering further to force the test green.
- Manual verification (Step 3) is the primary check for a Server Component
  page with no existing render test.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0 (no regression in whatever test suite exists)
- [ ] `pnpm lint` exits 0
- [ ] Manual smoke check (Step 3) confirms identical rendering for all
      three scope scenarios
- [ ] `grep -c "await resolve" "src/app/(dashboard)/perencanaan/rencana/[periodeId]/page.tsx"` shows the four `resolve*UseCase()` calls now appear inside `Promise.all([...])` blocks rather than as four separate top-level `await` statements (manually confirm by reading the diff, not just the count)
- [ ] No files outside the in-scope file are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Reading the full function reveals a dependency between `periodeResult`,
  `allPeriodes`, or the `Ensure...` call that this plan's "Current state"
  section missed (e.g. one of them is used to construct the input to
  another before this plan's proposed batching point) — report the actual
  dependency instead of forcing them into the same `Promise.all`.
- `resolveUnitScopeForSession` has a side effect (e.g. writes something)
  that must happen strictly before `resolveFindPeriodePerencanaanUseCase`
  runs, for a reason not visible in this page's code alone — report this
  rather than assuming Step 2's batching is safe.
- The manual smoke check (Step 3) shows any visual or behavioral
  difference from the pre-change page for any of the three scope
  scenarios.

## Maintenance notes

- The sibling index page
  (`"src/app/(dashboard)/perencanaan/rencana/page.tsx"`) calls the same
  `EnsurePeriodePerencanaanAktifDanBerikutnya` use case before redirecting
  into this detail page — meaning a single navigation into
  `/perencanaan/rencana` currently runs this idempotent check twice. This
  plan does not address that duplication (it's a separate, smaller finding)
  — a future plan could have the index page skip the full `Ensure` call and
  use a lighter "find active periode id" read instead, now that this page's
  own `Ensure` call is already parallelized with its other fetches.
- If a future change adds a new top-level fetch to this page's setup
  section, check whether it has a real data dependency on `session`/`scope`/
  `periodeId` before defaulting to a sequential `await` — prefer adding it
  to one of the two existing `Promise.all` batches (or a new one) if it's
  independent, to keep this page's latency profile from regressing back to
  fully sequential.
