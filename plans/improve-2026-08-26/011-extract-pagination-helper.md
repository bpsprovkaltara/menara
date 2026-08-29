# Plan 011: Extract a shared pagination helper to remove duplicated skip/take/count boilerplate across 12 Prisma repositories

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/infrastructure/database/repositories/`
> If any repository file changed since this plan was written, re-read that
> specific file's `findAll` before migrating it — the "Current state"
> section shows the pattern as of the planned commit, not a guarantee every
> one of the 12 files still matches it verbatim.

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

Twelve Prisma repository files each hand-roll the identical
`page`/`limit` → `skip`/`take` + `$transaction`-wrapped `findMany`+`count`
pattern:

`PrismaUnitKerjaRepository.ts`, `PrismaRencanaPenugasanRepository.ts`,
`PrismaFormasiJabatanRepository.ts`, `PrismaPenilaianMutasiRepository.ts`,
`PrismaPenilaianTugasBelajarRepository.ts`,
`PrismaDokumenKepegawaianRepository.ts`, `PrismaPegawaiRepository.ts`,
`PrismaPenetapanPakRepository.ts`, `PrismaAkBulananRepository.ts`,
`PrismaRiwayatJabatanRepository.ts`, `PrismaPenugasanJabatanRepository.ts`,
`PrismaKebutuhanPegawaiRepository.ts` — confirmed all 12 files exist at
these paths under `src/infrastructure/database/repositories/`.

No shared `paginate()` helper exists anywhere in `src/` (confirmed: no
match for a generic pagination utility under `src/infrastructure/database/`).
Any future change to pagination semantics — a max-limit cap, switching to
cursor-based pagination, a different isolation level for the read — requires
touching all 12 files in lockstep, and they can already drift from each
other silently (e.g. one might use `Prisma.sql` templating, another plain
object `where`, with no single place enforcing consistency).

This plan extracts one small, generic helper and migrates all 12 call
sites to use it, preserving each repository's specific `where`/`orderBy`/
`include` logic exactly as it is today — this is a mechanical extraction,
not a behavior change.

## Current state

The canonical pattern, from `PrismaFormasiJabatanRepository.ts` (read in
full during the audit that produced this plan):

```ts
async findAll(filter: FormasiJabatanFilter): Promise<{ data: FormasiJabatan[]; total: number }> {
  const { search, satkerId, jenisJabatan, jenjangJabatanId, page = 1, limit = 20 } = filter;
  const skip = (page - 1) * limit;

  const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
  if (search) where.namaJabatan = { contains: search, mode: "insensitive" };
  if (satkerId) where.satkerId = satkerId;
  if (jenisJabatan) where.jenisJabatan = jenisJabatan;
  if (jenjangJabatanId) where.jenjangJabatanId = jenjangJabatanId;

  const [data, total] = await this.prisma.$transaction(async (tx) => {
    const data = await tx.formasiJabatan.findMany({
      where, skip, take: limit, orderBy: { namaJabatan: "asc" },
    });
    const total = await tx.formasiJabatan.count({ where });
    return [data, total];
  });

  return { data: data.map(mapToEntity), total };
}
```

The shape that repeats across all 12 files (verify each one individually
during Step 2 — do not assume every file matches this exactly; some may
use a slightly different default `limit`, or fetch `data`/`total` outside
a `$transaction`, which the audit flagged as an isolation-level
inconsistency worth normalizing while you're in each file):
1. Destructure `page = 1`, `limit = <some default>` from the filter.
2. Compute `skip = (page - 1) * limit`.
3. Build a `where` object specific to that entity.
4. Run `findMany({ where, skip, take: limit, orderBy })` and
   `count({ where })`, ideally inside one `$transaction` (some files may
   not currently wrap both in a transaction — normalize this while
   migrating, since a helper naturally enforces it).
5. Map rows to entities and return `{ data, total }`.

Steps 1, 2, and 4 (the transaction wrapping + count) are pure boilerplate,
identical in shape everywhere. Steps 3 and 5 (the `where` clause and the
entity mapper) are entity-specific and must NOT be generalized — they stay
in each repository file.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, unchanged behavior |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should create/modify):
- `src/infrastructure/database/prisma/paginate.ts` (new file — the shared helper)
- All 12 repository files listed above (migrate their `findAll` to call the
  helper; no other method in these files should change)
- Any existing test file covering one of these 12 repositories' `findAll`
  (find via `grep -rl "findAll" tests/` filtered to files that import one
  of the 12) — these must continue to pass unchanged; do not weaken
  assertions to accommodate the refactor.

**Out of scope** (do NOT touch, even though they look related):
- Any repository NOT in the list of 12 — even if it has a similar-looking
  `findAll`, only migrate the confirmed 12; if you find a 13th during this
  work, note it in your final report as a follow-up candidate, don't fold
  it into this plan's scope silently.
- The `where`-building logic, `include` clauses, `orderBy` clauses, or
  entity mappers in any of the 12 files — these are entity-specific and
  stay exactly as they are, just called through the new helper instead of
  duplicated inline.
- Any method other than `findAll` on these 12 files (e.g. `create`,
  `update`, `delete`, `findById`) — untouched.
- Switching to cursor-based pagination — explicitly out of scope; this
  plan only deduplicates the existing offset-based (`page`/`limit`)
  approach, it does not change the pagination strategy itself.

## Git workflow

- Branch: `advisor/011-extract-pagination-helper`
- Commit message style: conventional commits (e.g. `refactor(database): extract shared paginate() helper, migrate 12 repositories`)
- Recommend committing per-repository-file (12 small commits) or in 2-3
  logical batches, rather than one giant commit — makes the mechanical
  migration easy to review and easy to bisect if one migration introduces
  a subtle behavior change. Do NOT push or open a PR unless the operator
  instructed it.

## Steps

### Step 1: Write the shared helper

Create `src/infrastructure/database/prisma/paginate.ts`:

```ts
import type { PrismaClient } from "@/generated/prisma/client";

export interface PaginateArgs<TWhere, TOrderBy> {
  page?: number;
  limit?: number;
  where: TWhere;
  orderBy: TOrderBy;
}

export interface PaginateResult<TRow> {
  rows: TRow[];
  total: number;
}

/**
 * Skip/take + count, wrapped in one transaction so both reads see a
 * consistent snapshot. Generic over the Prisma delegate's findMany/count
 * shape — callers pass the bound model delegate (e.g. `tx.formasiJabatan`).
 */
export async function paginate<TRow, TWhere, TOrderBy>(
  prisma: PrismaClient,
  model: {
    findMany(args: { where: TWhere; orderBy: TOrderBy; skip: number; take: number }): Promise<TRow[]>;
    count(args: { where: TWhere }): Promise<number>;
  },
  args: PaginateArgs<TWhere, TOrderBy>
): Promise<PaginateResult<TRow>> {
  const { page = 1, limit = 20, where, orderBy } = args;
  const skip = (page - 1) * limit;

  const [rows, total] = await prisma.$transaction(async () => {
    const rows = await model.findMany({ where, orderBy, skip, take: limit });
    const total = await model.count({ where });
    return [rows, total] as const;
  });

  return { rows, total };
}
```

Note: the exact generic typing above may need adjustment once you try it
against a real Prisma delegate type (Prisma's generated delegate types are
stricter than the minimal structural interface sketched here) — if
TypeScript rejects this shape when you wire up the first repository in
Step 2, adjust the helper's signature to fit (e.g. accepting the delegate
type directly via a generic parameter bound to Prisma's `DelegateArgs`
pattern), but keep the external call shape (`paginate(prisma, model, {
page, limit, where, orderBy })` returning `{ rows, total }`) the same if at
all possible, since all 12 call sites will be written against it.

**Verify**: `pnpm type-check` → exit 0 for this new file in isolation
(no callers yet).

### Step 2: Migrate one repository first, as a template

Start with `PrismaFormasiJabatanRepository.ts` (the pattern this plan is
based on). Change its `findAll`:

```diff
+ import { paginate } from "@/infrastructure/database/prisma/paginate";

  async findAll(filter: FormasiJabatanFilter): Promise<{ data: FormasiJabatan[]; total: number }> {
-   const { search, satkerId, jenisJabatan, jenjangJabatanId, page = 1, limit = 20 } = filter;
-   const skip = (page - 1) * limit;
+   const { search, satkerId, jenisJabatan, jenjangJabatanId, page, limit } = filter;

    const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
    if (search) where.namaJabatan = { contains: search, mode: "insensitive" };
    if (satkerId) where.satkerId = satkerId;
    if (jenisJabatan) where.jenisJabatan = jenisJabatan;
    if (jenjangJabatanId) where.jenjangJabatanId = jenjangJabatanId;

-   const [data, total] = await this.prisma.$transaction(async (tx) => {
-     const data = await tx.formasiJabatan.findMany({ where, skip, take: limit, orderBy: { namaJabatan: "asc" } });
-     const total = await tx.formasiJabatan.count({ where });
-     return [data, total];
-   });
-   return { data: data.map(mapToEntity), total };
+   const { rows, total } = await paginate(this.prisma, this.prisma.formasiJabatan, {
+     page, limit, where, orderBy: { namaJabatan: "asc" },
+   });
+   return { data: rows.map(mapToEntity), total };
  }
```

**Verify**: `pnpm type-check` → exit 0. `pnpm test -- formasi-jabatan` (or
whatever the existing test file for this repository is named) → passes
unchanged.

### Step 3: Migrate the remaining 11 repositories, one at a time

For each of the remaining 11 files, open it, find its `findAll` method,
and apply the same transformation: replace the inline `skip` computation +
`$transaction` block with a call to `paginate(...)`, passing that file's
own `where`/`orderBy`, keeping its own entity mapper (`.map(mapToEntity)`
or equivalent) applied to `rows`.

Before migrating each file, re-read its current `findAll` — do not assume
every one of the 11 matches the `FormasiJabatan` template byte-for-byte;
some may have a different default `limit`, additional `include` clauses
(pass `include` through as an extra field on the `model.findMany` call if
the generic helper needs it — extend the helper's `PaginateArgs`/model
interface to accept an optional `include` if any repository needs it,
rather than working around the helper), or may not currently wrap
`findMany`+`count` in a transaction at all (migrating these to use the
helper is a a genuine (small) improvement — they gain the transaction
wrapping for free — note this in your final report for any file where this
was the case, since it's a minor behavior change: consistent
read-snapshot semantics where there previously wasn't one).

**Verify after each file**: `pnpm type-check` → exit 0. Run that file's
existing test (if one exists) before moving to the next file, so a broken
migration is caught immediately rather than after all 12 are done.

### Step 4: Final full-suite verification

**Verify**: `pnpm type-check` → exit 0.
**Verify**: `pnpm test` → all pass.
**Verify**: `pnpm lint` → exit 0.
**Verify**: `grep -rln "const skip = (page - 1) \* limit" src/infrastructure/database/repositories/` → returns no matches (confirms the duplicated computation is gone everywhere it was migrated).

## Test plan

- No new tests are added — this is a pure refactor of existing, tested
  pagination logic. Every existing test covering one of the 12
  repositories' `findAll` (or a use case/route that calls it) must
  continue to pass unchanged.
- If any of the 12 files currently has NO test coverage for its `findAll`
  at all, that's a pre-existing gap (out of scope for this plan to fill —
  it's a tech-debt/tests finding, not this one); do not add new tests for
  it here, just make sure the refactor doesn't change its behavior (spot-
  check via `pnpm type-check` and a careful line-by-line diff review).

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `src/infrastructure/database/prisma/paginate.ts` exists
- [ ] All 12 listed repository files' `findAll` methods call `paginate(...)`
      instead of hand-rolling `skip`/`$transaction`/`count`
- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0, no existing test's assertions were weakened
- [ ] `pnpm lint` exits 0
- [ ] `grep -rln "const skip = (page - 1) \* limit" src/infrastructure/database/repositories/` returns no matches
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- Any of the 12 files' actual `findAll` differs from the general pattern
  in a way the generic `paginate()` helper can't accommodate without
  becoming entity-specific itself (e.g. a raw SQL query instead of
  `findMany`, or pagination combined with a `groupBy`) — migrate the other
  11 and report this one as a deliberate exception, don't force-fit it.
- Migrating any file changes its behavior in a way that breaks an existing
  test — do not "fix" the test to match the new behavior; report which
  file and what changed.
- The generic TypeScript typing for `paginate()` cannot be made to work
  cleanly against Prisma's generated delegate types after a reasonable
  attempt — report the specific type error and either propose loosening
  the helper's genericity (e.g. accepting `any` for the delegate with a
  narrow, well-commented justification) or report that this extraction
  isn't worth the type-safety cost, rather than silently sprinkling `as any`
  across all 12 call sites.

## Maintenance notes

- Any NEW repository added in the future that needs offset pagination
  should use `paginate()` from the start — this is now the established
  pattern; a code reviewer should flag a hand-rolled `skip`/`take`/`count`
  block in review as a sign the helper should have been used.
- If a future requirement needs cursor-based pagination for one specific
  high-volume list (e.g. the sync API already uses keyset/cursor
  pagination for a different reason — see `docs/SYNC-API.md`), that's a
  parallel, separate pattern for that specific use case, not a reason to
  change what `paginate()` does here.
