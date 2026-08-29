# Plan 013: Split two god-files — SyncPegawaiFromExcel.ts and the KP pegawai detail page

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts "src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page.tsx"`
> If either file changed significantly since this plan was written (more
> than a handful of lines), re-derive the structural line map in "Current
> state" from the live file before proceeding — a large refactor plan
> written against stale line numbers is worse than useless.
>
> **This plan has two independent parts (A and B). Either can be done
> without the other — if you only have time/budget for one, do Part A
> first (higher-risk file, but a cleaner mechanical split); Part B is
> lower-risk (presentational only) and can be deferred or done separately.**

## Status

- **Priority**: P3
- **Effort**: L (Part A) / M (Part B)
- **Risk**: MED (Part A — touches core HR roster sync) / LOW (Part B — pure presentational extraction)
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts` is 1028 lines —
roughly 18× the median TS/TSX file size in this repo (~58 lines) —
combining header-alias parsing, row normalization, plan
diffing/digest computation, and the transactional write path all in one
file. Any change to the Excel roster format touches a single very large
file with many unrelated concerns mixed together, raising review risk and
merge-conflict surface on the system's core employee-roster sync path.

`"src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page.tsx"` is 711
lines, with the entire page as one async function whose body (from the
data-fetching through the JSX) is not broken into named subcomponents —
confirmed structurally: six `<SectionCard>` blocks (Ringkasan, Riwayat
Golongan/Jabatan or similar, AK detail, Riwayat Perubahan AK, and two more)
are all inlined directly in the page function rather than extracted.

## Part A: Split SyncPegawaiFromExcel.ts

### Current state (structural map, confirmed via the file's top-level
declarations)

```
95-190   type definitions (PegawaiSyncMode, NormalizedRosterRow, ExistingPegawaiSnapshot,
         PegawaiSyncReferences, PegawaiSyncPlanRecord, PegawaiSyncPlan, PegawaiSyncResult,
         PegawaiSyncSummary, PegawaiSyncPreview) + PegawaiSyncValidationError class
202-329  low-level parsing helpers: normalizeKey, text, requiredText, optionalText,
         parseRosterDate (exported), validUtcDate, parseJenisKelamin,
         parseStatusKepegawaian, deriveJenisJabatan, deriveRole, buildEmail
329-394  normalizeRosterRow (exported) — maps a raw sheet row to NormalizedRosterRow
380-394  resolveUnitKerjaId
649-677  findHeaderIndex, sheetRowsToObjects — sheet-shape detection
677-739  parsePegawaiWorkbook (exported) — entry point: buffer -> NormalizedRosterRow[]

394-619  buildPegawaiSyncPlan (exported) — the diffing engine: compares normalized
         rows against existing DB snapshot, produces create/update/deactivate plan
619-626  sameSyncValue — value-equality helper used by the diff
626-649  computePegawaiSyncPlanDigest (exported)
739-843  loadPegawaiSyncPlan — orchestrates parse + fetch existing + build plan
843-855  summarizePlan

855-887  previewPegawaiSync (exported) — preview-only entry point
887-1007 applyPegawaiSync (exported) — the transactional write path (tx.pegawai.create/update loop)
1007-1028 syncPegawaiFromWorkbook (exported) — top-level orchestrator combining parse+plan+apply
```

Target split (three files, each with a single clear responsibility):

1. **`src/core/use-cases/pegawai/sync/parse-roster.ts`** — everything from
   the "low-level parsing helpers" through `parsePegawaiWorkbook`:
   `normalizeKey`, `text`, `requiredText`, `optionalText`, `parseRosterDate`,
   `validUtcDate`, `parseJenisKelamin`, `parseStatusKepegawaian`,
   `deriveJenisJabatan`, `deriveRole`, `buildEmail`, `normalizeRosterRow`,
   `resolveUnitKerjaId`, `findHeaderIndex`, `sheetRowsToObjects`,
   `parsePegawaiWorkbook`. Also move `NormalizedRosterRow` here (the type
   this module's functions produce/consume).
2. **`src/core/use-cases/pegawai/sync/build-sync-plan.ts`** —
   `buildPegawaiSyncPlan`, `sameSyncValue`, `computePegawaiSyncPlanDigest`,
   `loadPegawaiSyncPlan`, `summarizePlan`. Also move `ExistingPegawaiSnapshot`,
   `PegawaiSyncReferences`, `PegawaiSyncPlanRecord`, `PegawaiSyncPlan`,
   `PegawaiSyncSummary`, `PegawaiSyncPreview` here (the types this module
   produces/consumes).
3. **`src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts`** (this file
   stays, shrunk) — keeps `PegawaiSyncMode`, `PegawaiSyncResult`,
   `PegawaiSyncValidationError`, and the three top-level orchestration
   functions: `previewPegawaiSync`, `applyPegawaiSync`,
   `syncPegawaiFromWorkbook`. These import from the two new files instead
   of having the implementation inline.

### Scope (Part A)

**In scope**:
- `src/core/use-cases/pegawai/sync/parse-roster.ts` (new)
- `src/core/use-cases/pegawai/sync/build-sync-plan.ts` (new)
- `src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts` (shrunk, re-exports
  or re-imports as needed)
- Any file importing from `SyncPegawaiFromExcel.ts` today (find via `grep
  -rln "from.*SyncPegawaiFromExcel" src/ tests/`) — update import paths for
  anything that moved (e.g. if a test imports `normalizeRosterRow` directly,
  its import path changes to the new `parse-roster.ts` location). **To
  avoid a large blast radius of import-path changes across many files**,
  re-export every originally-exported symbol from `SyncPegawaiFromExcel.ts`
  as a barrel (`export * from "./sync/parse-roster"; export * from
  "./sync/build-sync-plan";` at the top of the shrunk file) — this keeps
  every existing external import path (`from
  "@/core/use-cases/pegawai/SyncPegawaiFromExcel"`) working unchanged, and
  only the internal file organization changes. Prefer this barrel approach
  over updating every call site, unless the operator's conventions in this
  repo clearly disfavor barrel re-exports (check a few other multi-file
  modules under `src/core/use-cases/` for precedent before deciding).

**Out of scope**:
- Any change to the actual parsing/diffing/write LOGIC — this is a pure
  file-organization refactor; every function's implementation is moved
  verbatim, not rewritten.
- `applyPegawaiSync`'s transactional write path itself — stays in the main
  file, unchanged internally.
- The route(s) that call `previewPegawaiSync`/`applyPegawaiSync` (e.g.
  `src/app/api/v1/pegawai/sync/{preview,apply}/route.ts`) — only touched if
  the barrel re-export approach fails and import paths must be updated
  directly (see above).

### Steps (Part A)

**Step A1**: Read the full file once more, confirming the exact line
ranges above still match (they were confirmed at commit `359791b`; if
`git diff` in the drift check shows changes, re-derive the map first).

**Step A2**: Create `parse-roster.ts`, moving the listed functions/types
verbatim (cut from `SyncPegawaiFromExcel.ts`, paste into the new file,
adjust imports at the top of the new file for anything those functions
depend on — e.g. `JenisKelamin`, `StatusKepegawaian`, `JenisJabatan`,
`OrganizationRole` from `@/generated/prisma/client`).

**Verify**: `pnpm type-check` → will fail (expected, `SyncPegawaiFromExcel.ts`
still references the moved symbols without importing them). Continue.

**Step A3**: Create `build-sync-plan.ts`, moving its listed
functions/types verbatim, importing what it needs from `parse-roster.ts`
(e.g. `NormalizedRosterRow`) and from Prisma/other existing imports.

**Verify**: `pnpm type-check` → still failing at `SyncPegawaiFromExcel.ts`.
Continue.

**Step A4**: In `SyncPegawaiFromExcel.ts`, remove the moved code and add
the barrel re-exports at the top:
```ts
export * from "./sync/parse-roster";
export * from "./sync/build-sync-plan";
```
Adjust the three remaining orchestration functions
(`previewPegawaiSync`/`applyPegawaiSync`/`syncPegawaiFromWorkbook`) to
import what they call from the two new modules (they can rely on the
barrel re-export for their own internal use too, or import directly from
the sub-modules — pick whichever is clearer; internal imports from
`./sync/parse-roster` directly are preferred over relying on the barrel
for the file's own internal calls).

**Verify**: `pnpm type-check` → exit 0.

**Step A5**: Run the full test suite for this module.

**Verify**: `pnpm test -- pegawai-sync` (and any other test file matching
`grep -rl "SyncPegawaiFromExcel\|normalizeRosterRow\|buildPegawaiSyncPlan\|parsePegawaiWorkbook" tests/`)
→ all pass, unchanged, with zero modification to any test file (if a test
imports a moved symbol directly rather than through the barrel, and the
barrel re-export is in place, its import path does not need to change —
confirm this is actually true by running it, don't assume).

**Verify**: `pnpm test` (full suite) → all pass.
**Verify**: `pnpm lint` → exit 0.

## Part B: Split the KP pegawai detail page into subcomponents

### Current state (structural map, confirmed via the file)

`"src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page.tsx"`, 711 lines.
`export default async function PakPegawaiDetailPage(...)` starts at line
57 and its body — data fetching plus JSX — runs to line 711. Six
`<SectionCard>` blocks are inlined directly in the JSX:

```
lines 150-231  SectionCard #1
lines 234-413  SectionCard #2  (largest — likely the AK/riwayat detail table)
lines 418-504  SectionCard #3
lines 508-549  SectionCard #4  (title="Riwayat Perubahan AK")
lines 556-685  SectionCard #5
lines 688-705  SectionCard #6
```

(Read each section's actual `title`/content before extracting, to name
the new component files meaningfully — this plan does not prescribe exact
names for sections #1/#3/#5/#6 since their titles weren't captured during
the audit; name each new file after that section's actual heading/purpose,
in kebab-case, e.g. `riwayat-perubahan-ak-section.tsx` for #4.)

### Scope (Part B)

**In scope**:
- `"src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page.tsx"` (shrunk to
  data-fetching + composing the extracted sections)
- New sibling component files in the same route folder, one per extracted
  `<SectionCard>` block (up to 6 new files, named after each section's
  actual content — see above)

**Out of scope**:
- Any data-fetching logic, use-case calls, or business logic in the page —
  this plan only extracts JSX presentation into subcomponents; the data
  each section needs should be fetched once in the page function (as it is
  today) and passed down as props, not re-fetched inside the new
  subcomponents.
- Any other page in this route group — only this one file.
- Design/visual changes — the rendered output must be pixel-identical
  before and after; this is a structural extraction, not a redesign.

### Steps (Part B)

**Step B1**: Read the full file. For each of the 6 `<SectionCard>` blocks,
note: its exact prop inputs (what data from the page function's scope it
reads), its `title` (if any), and whether it needs any local
state/handlers (e.g. an expand/collapse toggle) that would need to become
a Client Component (`"use client"`) if extracted — Server Components
can't have interactive state; if a section has no interactivity, it can
stay a Server Component subcomponent (just a function returning JSX, no
directive needed, still rendered as part of the async page tree).

**Verify**: You can list, for each of the 6 sections, its props interface
and whether it needs `"use client"`.

**Step B2**: Extract each section into its own file, following this
repo's existing component conventions — check an existing small,
single-purpose component under the same route folder (or
`src/components/ui/`) for file-naming and export style before creating the
new ones (default export vs named export, props-interface naming, etc.).

For each section:
1. Create `<section-name>.tsx` with a component (e.g. `export function
   RiwayatPerubahanAkSection(props: {...}) { return <SectionCard
   title="Riwayat Perubahan AK">...</SectionCard>; }`).
2. Remove the corresponding JSX block from `page.tsx`, replacing it with
   `<RiwayatPerubahanAkSection {...relevantProps} />`.

Do this one section at a time, verifying after each (see Step B3) rather
than extracting all 6 before checking anything.

**Verify per section**: `pnpm type-check` → exit 0 after each extraction.

**Step B3**: Manual visual check after all 6 are extracted.

Since this is a Server Component page with (per the audit) no existing
render test, start the dev server and visually compare the page before
and after the full extraction for at least one real pegawai id — every
section should render identically (same data, same layout, same
conditional/empty states).

**Verify**: `pnpm dev`, visit
`/kenaikan-pangkat/pegawai/<a-real-id>` — page is visually identical to
before this change. Pay particular attention to any conditional rendering
(a section that's hidden/different when data is missing) — confirm those
branches still behave the same after extraction.

**Verify**: `pnpm type-check` → exit 0. `pnpm lint` → exit 0. `pnpm test` →
all pass (no existing test should reference this page's internals directly,
but confirm via `grep -rl "PakPegawaiDetailPage" tests/`).

## Test plan

- **Part A**: No new tests required — this is a pure file-reorganization
  with identical exported behavior via the barrel re-export. Every
  existing test exercising `SyncPegawaiFromExcel`'s exported functions
  (`previewPegawaiSync`, `applyPegawaiSync`, `syncPegawaiFromWorkbook`, and
  any lower-level function a test imports directly) must pass unchanged.
- **Part B**: No new automated tests required (Server Component page with
  no existing render-test infrastructure); the manual visual check in Step
  B3 is the verification. If this repo later adds a rendering-test setup
  for pages, this page would be a good candidate to add one to, but that's
  out of scope here.

## Done criteria

Machine-checkable. ALL must hold:

**Part A**:
- [ ] `src/core/use-cases/pegawai/sync/parse-roster.ts` and
      `build-sync-plan.ts` exist
- [ ] `SyncPegawaiFromExcel.ts` is meaningfully shorter (well under half its
      original 1028 lines)
- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0, zero test files modified (barrel re-export keeps
      all existing import paths working)
- [ ] `pnpm lint` exits 0

**Part B**:
- [ ] `"src/app/(dashboard)/kenaikan-pangkat/pegawai/[id]/page.tsx"` is
      meaningfully shorter (well under half its original 711 lines)
- [ ] Up to 6 new sibling component files exist, one per extracted section
- [ ] `pnpm type-check` exits 0, `pnpm lint` exits 0
- [ ] Manual visual check (Step B3) confirms identical rendering

**Both**:
- [ ] No files outside each part's in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated (can mark
      Part A and Part B separately if done at different times — see
      Maintenance notes)

## STOP conditions

Stop and report back (do not improvise) if:

- **Part A**: Any function's actual dependencies (imports) are more
  entangled between the "parse" and "build-sync-plan" groupings than this
  plan's structural map suggests (e.g. `buildPegawaiSyncPlan` turns out to
  need a low-level helper not listed in "parse-roster.ts"'s move-list) —
  move that specific function to wherever it's actually used most, note
  the deviation from this plan's file-assignment in your report, but keep
  the three-file split intent.
- **Part A**: The barrel re-export approach causes a naming collision
  between `parse-roster.ts` and `build-sync-plan.ts` exports (e.g. both
  happen to export a same-named helper) — rename one at the source, don't
  suppress the TypeScript error.
- **Part A**: Any existing test fails after the split and the failure isn't
  an import-path issue (i.e. actual behavior changed) — this would mean a
  function was moved incorrectly (e.g. a closure-captured variable lost);
  report it, don't patch the test.
- **Part B**: A section turns out to need interactive client-side state
  (e.g. an expand/collapse) that the audit didn't note — mark that specific
  extracted component with `"use client"` and pass only serializable props
  into it (per this repo's Server/Client Component boundary rules); if
  that's not straightforward, report which section and why before forcing
  it.
- **Part B**: The manual visual check shows any difference, however small,
  from the pre-change rendering.

## Maintenance notes

- **Part A**: Future changes to the Excel roster format's column
  aliases/parsing rules belong in `parse-roster.ts`; changes to
  create/update/deactivate diffing logic belong in `build-sync-plan.ts`;
  changes to the transactional write mechanics belong in the main
  `SyncPegawaiFromExcel.ts`. A reviewer should push back if a future PR
  adds parsing logic into the main file again — that's exactly the
  god-file pattern this plan removed.
- **Part A**: If, after this split, no external caller actually needs the
  barrel's wide re-export surface (i.e. everything only ever imports
  `previewPegawaiSync`/`applyPegawaiSync`/`syncPegawaiFromWorkbook` from
  the main file), a future cleanup could narrow the barrel to just those
  three and have internal callers import from the sub-modules directly —
  not necessary now, but worth revisiting if the wide re-export ever causes
  confusion about where a symbol "really" lives.
- **Part B**: If a future redesign changes this page's layout
  significantly, the section-per-file structure this plan establishes
  makes it easy to reorder/remove sections without touching unrelated
  ones — that's the main ongoing benefit, not just line-count reduction.
- Part A and Part B can be executed and reported independently — if only
  one is done in a given pass, update only that part's status/notes in
  `plans/improve-2026-08-26/README.md` and leave the other part's status as
  TODO with a note on what's left.
