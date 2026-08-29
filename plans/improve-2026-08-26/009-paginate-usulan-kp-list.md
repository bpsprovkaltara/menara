# Plan 009: Add pagination to the usulan-kenaikan-pangkat list endpoint

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/shared/validations/usulan-kp.validation.ts src/app/api/v1/usulan-kenaikan-pangkat/route.ts src/core/use-cases/usulan-kp/ListUsulan.ts src/core/repositories/IUsulanKenaikanPangkatRepository.ts src/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository.ts`
> If any of these changed since this plan was written, compare the "Current
> state" excerpts below against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S/M
- **Risk**: LOW
- **Depends on**: none
- **Category**: perf
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`GET /api/v1/usulan-kenaikan-pangkat` has no pagination anywhere in its
stack: `listUsulanSchema` only accepts `pegawaiId`/`statusUsulan`, the route
passes parsed input straight to the use case, `ListUsulan.execute()` returns
the full array from `repo.findAll()`, and
`PrismaUsulanKenaikanPangkatRepository.findAll()` has no `skip`/`take` —
every matching row is returned, joined with `golonganAwal`, `golonganTujuan`,
`periode`, and `pegawai` relations. A caller with no filters gets the
entire historical usulan-kenaikan-pangkat table in one response — a table
that grows every KP cycle, every year, indefinitely. This repo already has
an established pagination convention (`page`/`limit` query params → `skip`/
`take` inside a `$transaction` alongside a `count`) used by at least
`PrismaFormasiJabatanRepository`, `PrismaUnitKerjaRepository`, and
`PrismaRencanaPenugasanRepository` — this plan applies that same pattern
here.

## Current state

- `src/shared/validations/usulan-kp.validation.ts` — current
  `listUsulanSchema`:
  ```ts
  export const listUsulanSchema = z.object({
    pegawaiId: z.string().uuid().optional(),
    statusUsulan: statusUsulanEnum.optional(),
  });
  ```
- `src/app/api/v1/usulan-kenaikan-pangkat/route.ts` — current `GET`:
  ```ts
  export async function GET(req: NextRequest) {
    return withErrorMapping(async () => {
      await requireHrRead();
      const parsed = listUsulanSchema.safeParse(
        Object.fromEntries(req.nextUrl.searchParams)
      );
      if (!parsed.success) {
        throw new ValidationError("Validation failed", parsed.error.issues);
      }
      const list = unwrap(await resolveListUsulanUseCase().execute(parsed.data));
      return ok(list.map((u) => u.toJSON()));       // <-- no total/meta, plain array
    });
  }
  ```
- `src/core/use-cases/usulan-kp/ListUsulan.ts` (full file):
  ```ts
  export class ListUsulan {
    constructor(private readonly repo: IUsulanKenaikanPangkatRepository) {}

    async execute(
      filter: UsulanKenaikanPangkatFilter = {}
    ): Promise<Result<UsulanKenaikanPangkat[], DomainError>> {
      return ok(await this.repo.findAll(filter));
    }
  }
  ```
- `src/core/repositories/IUsulanKenaikanPangkatRepository.ts` — current
  filter and method:
  ```ts
  export interface UsulanKenaikanPangkatFilter {
    pegawaiId?: string;
    statusUsulan?: StatusUsulan;
    /** Scope KEPALA (subtree) — join ke pegawai.unitKerjaId. */
    unitKerjaIds?: string[];
  }
  // ...
  findAll(filter: UsulanKenaikanPangkatFilter): Promise<UsulanKenaikanPangkat[]>;
  ```
- `src/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository.ts`
  — current `findAll`:
  ```ts
  async findAll(filter: UsulanKenaikanPangkatFilter): Promise<UsulanKenaikanPangkat[]> {
    const rows = await this.prisma.usulanKenaikanPangkat.findMany({
      where: {
        ...(filter.pegawaiId && { pegawaiId: filter.pegawaiId }),
        ...(filter.statusUsulan && { statusUsulan: filter.statusUsulan }),
        ...(filter.unitKerjaIds && {
          pegawai: { unitKerjaId: { in: filter.unitKerjaIds } },
        }),
      },
      include,
      orderBy: { createdAt: "desc" },
    });
    return rows.map(mapToEntity);
  }
  ```
- **The pagination pattern to mirror** — `PrismaFormasiJabatanRepository.findAll`:
  ```ts
  async findAll(filter: FormasiJabatanFilter): Promise<{ data: FormasiJabatan[]; total: number }> {
    const { search, satkerId, jenisJabatan, jenjangJabatanId, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;
    const where: Prisma.FormasiJabatanWhereInput = { deletedAt: null };
    // ...where-building...
    const [data, total] = await this.prisma.$transaction(async (tx) => {
      const data = await tx.formasiJabatan.findMany({ where, skip, take: limit, orderBy: { namaJabatan: "asc" } });
      const total = await tx.formasiJabatan.count({ where });
      return [data, total];
    });
    return { data: data.map(mapToEntity), total };
  }
  ```
  Match this exact shape: default `page = 1`, `limit = 20`, `$transaction`
  wrapping `findMany` + `count` so both reads see a consistent snapshot.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including new/updated tests |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/shared/validations/usulan-kp.validation.ts` (add `page`/`limit` to
  `listUsulanSchema`)
- `src/app/api/v1/usulan-kenaikan-pangkat/route.ts` (thread `total` into
  the response meta)
- `src/core/use-cases/usulan-kp/ListUsulan.ts` (return type changes to
  `{ data, total }`)
- `src/core/repositories/IUsulanKenaikanPangkatRepository.ts` (add
  `page`/`limit` to `UsulanKenaikanPangkatFilter`, change `findAll`'s return
  type)
- `src/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository.ts`
  (implement `skip`/`take`/`count`)
- Any existing test file referencing `ListUsulan` or the
  `usulan-kenaikan-pangkat` route (find via `grep -rl
  "ListUsulan\|usulan-kenaikan-pangkat" tests/`) — update fakes/mocks to
  match the new return shape; do not weaken any existing assertion.
- Any other caller of `ListUsulan.execute()` or
  `IUsulanKenaikanPangkatRepository.findAll()` in `src/` (find via `grep -rn
  "resolveListUsulanUseCase\|\.findAll(" src/ | grep -i usulan`) — update
  each call site to destructure `{ data, total }` instead of treating the
  result as a bare array.

**Out of scope** (do NOT touch, even though they look related):
- `countActive()` — unrelated method on the same repository, unpaginated
  by design (it's a count, not a list) — do not touch it.
- `create`/`update`/`delete` on this repository — unrelated to this plan.
- Any UI component consuming this endpoint that isn't a direct caller found
  in the grep above — if the UI needs pagination controls added, that's a
  follow-up UI change, not part of this backend plan (the endpoint change
  is backward-incompatible in shape — see STOP conditions — so any broken
  UI caller found during the grep above IS in scope to fix its
  destructuring, but adding new pagination UI controls is not).

## Git workflow

- Branch: `advisor/009-paginate-usulan-kp-list`
- Commit message style: conventional commits (e.g. `perf(usulan-kp): paginate list endpoint to avoid unbounded full-table response`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Find every caller before changing the shape

```
grep -rn "resolveListUsulanUseCase\|ListUsulan" src/ tests/
grep -rn "IUsulanKenaikanPangkatRepository" src/ tests/
```

List every file that calls `.execute()` on `ListUsulan` or `.findAll()` on
this repository — this plan changes the return type from a bare array to
`{ data, total }`, so every one of these call sites needs updating in the
same change (a partial migration would silently break TypeScript
compilation, which `pnpm type-check` will catch, but confirm you've found
them all before starting rather than discovering them one compile error at
a time).

**Verify**: You have a complete list of files to update, gathered from the
grep output above.

### Step 2: Add page/limit to the filter and schema

`src/shared/validations/usulan-kp.validation.ts`:
```diff
  export const listUsulanSchema = z.object({
    pegawaiId: z.string().uuid().optional(),
    statusUsulan: statusUsulanEnum.optional(),
+   page: z.coerce.number().int().min(1).optional(),
+   limit: z.coerce.number().int().min(1).max(100).optional(),
  });
```
(Cap `limit` at 100 — mirror whatever max the existing paginated schemas in
this repo use; check `src/shared/validations/formasi-jabatan.validation.ts`
or similar for the established cap before picking a number, don't invent
one from scratch.)

`src/core/repositories/IUsulanKenaikanPangkatRepository.ts`:
```diff
  export interface UsulanKenaikanPangkatFilter {
    pegawaiId?: string;
    statusUsulan?: StatusUsulan;
    unitKerjaIds?: string[];
+   page?: number;
+   limit?: number;
  }
  // ...
- findAll(filter: UsulanKenaikanPangkatFilter): Promise<UsulanKenaikanPangkat[]>;
+ findAll(filter: UsulanKenaikanPangkatFilter): Promise<{ data: UsulanKenaikanPangkat[]; total: number }>;
```

**Verify**: `pnpm type-check` → fails at this point (expected — the Prisma
implementation and use case don't match the new signature yet). Continue.

### Step 3: Implement pagination in the Prisma repository

```diff
- async findAll(filter: UsulanKenaikanPangkatFilter): Promise<UsulanKenaikanPangkat[]> {
-   const rows = await this.prisma.usulanKenaikanPangkat.findMany({
-     where: {
-       ...(filter.pegawaiId && { pegawaiId: filter.pegawaiId }),
-       ...(filter.statusUsulan && { statusUsulan: filter.statusUsulan }),
-       ...(filter.unitKerjaIds && { pegawai: { unitKerjaId: { in: filter.unitKerjaIds } } }),
-     },
-     include,
-     orderBy: { createdAt: "desc" },
-   });
-   return rows.map(mapToEntity);
- }
+ async findAll(
+   filter: UsulanKenaikanPangkatFilter
+ ): Promise<{ data: UsulanKenaikanPangkat[]; total: number }> {
+   const { page = 1, limit = 20 } = filter;
+   const skip = (page - 1) * limit;
+   const where = {
+     ...(filter.pegawaiId && { pegawaiId: filter.pegawaiId }),
+     ...(filter.statusUsulan && { statusUsulan: filter.statusUsulan }),
+     ...(filter.unitKerjaIds && { pegawai: { unitKerjaId: { in: filter.unitKerjaIds } } }),
+   };
+   const [data, total] = await this.prisma.$transaction(async (tx) => {
+     const data = await tx.usulanKenaikanPangkat.findMany({
+       where,
+       include,
+       orderBy: { createdAt: "desc" },
+       skip,
+       take: limit,
+     });
+     const total = await tx.usulanKenaikanPangkat.count({ where });
+     return [data, total] as const;
+   });
+   return { data: data.map(mapToEntity), total };
+ }
```

**Verify**: `pnpm type-check` → still fails at `ListUsulan.ts` and any
other caller found in Step 1 (expected). Continue.

### Step 4: Update ListUsulan and the route

`src/core/use-cases/usulan-kp/ListUsulan.ts`:
```diff
+ export interface ListUsulanResult {
+   data: UsulanKenaikanPangkat[];
+   total: number;
+ }

  export class ListUsulan {
    constructor(private readonly repo: IUsulanKenaikanPangkatRepository) {}

    async execute(
      filter: UsulanKenaikanPangkatFilter = {}
-   ): Promise<Result<UsulanKenaikanPangkat[], DomainError>> {
+   ): Promise<Result<ListUsulanResult, DomainError>> {
      return ok(await this.repo.findAll(filter));
    }
  }
```

`src/app/api/v1/usulan-kenaikan-pangkat/route.ts`:
```diff
-   const list = unwrap(await resolveListUsulanUseCase().execute(parsed.data));
-   return ok(list.map((u) => u.toJSON()));
+   const { data, total } = unwrap(await resolveListUsulanUseCase().execute(parsed.data));
+   return ok(data.map((u) => u.toJSON()), { total });
```
(This matches the `ok(data, meta)` convention already used by other
paginated list routes in this codebase — e.g.
`src/app/api/v1/formasi-jabatan/route.ts` or similar; check one for the
exact `ok()` call shape with a second argument before assuming.)

**Verify**: `pnpm type-check` → fails only at whatever other call sites you
found in Step 1 that haven't been updated yet. Fix each one to destructure
`{ data, total }` instead of treating the result as a bare array.

**Verify**: `pnpm type-check` → exit 0.

### Step 5: Update or add tests

Update any existing test asserting the old bare-array return shape (found
in Step 1) to assert `{ data, total }` instead — do not delete assertions,
adapt them. Add at least one new test case: calling `ListUsulan.execute()`
(or the route, if there's a route-contract test file for this endpoint)
with `page: 2, limit: 5` against a fake repository seeded with more than 5
items, asserting the correct slice and `total` count are returned.

**Verify**: `pnpm test -- usulan` → all pass.

## Test plan

- Update any existing test(s) for `ListUsulan` / this route to the new
  `{ data, total }` shape (found via the Step 1 grep).
- Add a new pagination case: `page`/`limit` params return the correct slice
  and total count against a fake repository with more rows than one page.
- Add a case confirming the default (`page`/`limit` omitted) still behaves
  like "page 1, limit 20" — not an unbounded fetch.
- Verification: `pnpm test` → all pass.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0
- [ ] `pnpm lint` exits 0
- [ ] `grep -n "take: limit" src/infrastructure/database/repositories/PrismaUsulanKenaikanPangkatRepository.ts` shows the new paginated `findAll`
- [ ] Every call site found in Step 1's grep compiles against the new
      `{ data, total }` return shape (confirmed by `pnpm type-check` passing)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- A caller of `ListUsulan.execute()` or this repository's `findAll()` is
  found in a context where changing the return shape would be a breaking
  API contract change for an external consumer (e.g. a published API
  client, not just internal UI) — report this rather than silently
  changing a public contract.
- The existing `ok()` response helper doesn't support a second `meta`
  argument the way this plan assumes — check its actual signature; if it
  differs, report the actual shape and adapt without inventing new
  behavior in the shared helper.
- Any existing test asserts specific total-row-count behavior that would
  change meaning under pagination (e.g. a test relying on "all rows always
  returned") in a way that isn't just a shape update — report it rather
  than silently reducing test coverage.

## Maintenance notes

- The `unitKerjaIds` KEPALA-scope filter must continue to be applied
  correctly under pagination — the `where` clause (including
  `unitKerjaIds`) is passed to both the `findMany` and the `count` call
  inside the same `$transaction`, so the total reflects the scoped count,
  not the unscoped one. Any future filter added to this repository must
  follow the same pattern (apply to both calls, inside the transaction).
- If a future caller needs "all rows, no pagination" (e.g. an export/report
  feature), that should be a separate, explicitly-named repository method
  (e.g. `findAllUnpaged`), not a `limit: Infinity` workaround on this one.
