# Plan 006: Prevent deleting a UnitKerja that still has active child units or employees

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/unit-kerja/DeleteUnitKerja.ts src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts src/core/repositories/IUnitKerjaRepository.ts src/shared/lib/kepala-scope.ts`
> If any of these changed since this plan was written, compare the "Current
> state" excerpts below against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`DeleteUnitKerja.execute()` only checks that the unit exists, then calls
`repo.delete(id)`, which unconditionally soft-deletes it
(`deletedAt: new Date()`) with no check for child units (`unitKerja.parentId
= id`) or employees still assigned to it (`pegawai.unitKerjaId = id`). A
`SUPER_ADMIN` can soft-delete a satker that still has active employees or
child units.

Concretely, this breaks two things silently:
1. Most read paths filter `unitKerja: { deletedAt: null }` (e.g.
   `PrismaPetaJabatanRepository.loadSnapshot`), so employees whose
   `unitKerjaId` points at the now-deleted unit vanish from unit-scoped
   views and reports with no error.
2. `resolveKepalaUnitScope` builds its subtree walk only from non-deleted
   units, so deleting a middle unit orphans its still-active descendant
   units from any KEPALA's subtree walk — a KEPALA who legitimately leads
   that branch silently loses visibility into it and its employees, with no
   error surfaced anywhere in the UI.

This is exactly the kind of silent, hard-to-notice data-visibility bug this
system's "KEPALA scope must never silently become unbounded or silently
disappear" design principle exists to prevent (see `AGENTS.md`'s KEPALA
scope invariant) — except here it's the inverse failure: a legitimate
subtree silently disappears rather than a scope silently widening.

The fix adds a referential guard consistent with how this codebase already
guards other org-structure invariants (e.g. `TandaiSlotKepala`/
`TetapkanKepalaSatker` already validate before writing) — reject the delete
with a `ConflictError` naming the blocker, rather than silently succeeding.

## Current state

- `src/core/use-cases/unit-kerja/DeleteUnitKerja.ts` (full file):
  ```ts
  import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
  import { NotFoundError } from "@/core/errors/domain-error";
  import type { DomainError } from "@/core/errors/domain-error";
  import { err, ok, type Result } from "@/shared-kernel/result";

  export class DeleteUnitKerja {
    constructor(private readonly repo: IUnitKerjaRepository) {}

    async execute(id: string): Promise<Result<void, DomainError>> {
      const existing = await this.repo.findById(id);
      if (!existing) {
        return err(new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`));
      }
      await this.repo.delete(id);         // <-- no referential check
      return ok(undefined);
    }
  }
  ```
- `src/core/repositories/IUnitKerjaRepository.ts` — current interface (full
  file):
  ```ts
  import { UnitKerja, UnitKerjaProps } from "@/core/entities/UnitKerja";

  export interface UnitKerjaFilter {
    search?: string;
    parentId?: string | null;
    level?: number;
    page?: number;
    limit?: number;
  }

  export interface CreateUnitKerjaDTO { /* ... */ }
  export interface UpdateUnitKerjaDTO { /* ... */ }

  export interface IUnitKerjaRepository {
    findById(id: string): Promise<UnitKerja | null>;
    findByCode(code: string): Promise<UnitKerja | null>;
    findAll(filter: UnitKerjaFilter): Promise<{ data: UnitKerja[]; total: number }>;
    create(dto: CreateUnitKerjaDTO): Promise<UnitKerja>;
    update(id: string, dto: UpdateUnitKerjaDTO): Promise<UnitKerja>;
    delete(id: string): Promise<void>;
  }
  ```
  This plan adds one new method to this interface: `hasActiveDependents(id:
  string): Promise<{ childUnit: boolean; pegawai: boolean }>` (or similar —
  see Step 1).
- `src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts` —
  `delete()` method (full body):
  ```ts
  async delete(id: string): Promise<void> {
    await this.prisma.unitKerja.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
  ```
- `ConflictError` and `NotFoundError` are both in
  `src/core/errors/domain-error.ts` — already imported by
  `DeleteUnitKerja.ts` for `NotFoundError`; add `ConflictError` to that same
  import.
- Test convention: `tests/kepala-satker.test.ts` — shows this repo's
  fake-repository test pattern (a `fakeRepo()` helper returning an object
  literal satisfying `IUnitKerjaRepository`, with each method stubbed).
  Model this plan's new test file on that structure.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including new tests |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/core/repositories/IUnitKerjaRepository.ts` (add one method signature)
- `src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts`
  (implement the new method)
- `src/core/use-cases/unit-kerja/DeleteUnitKerja.ts` (call it, reject with
  `ConflictError` if blocked)
- A new test file, e.g. `tests/delete-unit-kerja-guard.test.ts`

**Out of scope** (do NOT touch, even though they look related):
- `src/shared/lib/kepala-scope.ts` — not modified; this plan prevents the
  orphaning scenario from happening in the first place, so no change is
  needed to how scope is computed.
- `src/app/api/v1/unit-kerja/[id]/route.ts` — the route already restricts
  `DELETE` to `SUPER_ADMIN`; no route-level change needed, the guard lives
  in the use case and is surfaced through the existing error-mapping
  pipeline (a thrown `ConflictError` already maps to HTTP 409 via
  `withErrorMapping` — verify this mapping exists for `ConflictError` before
  assuming it; if it doesn't, that itself is a STOP condition, not something
  to add under this plan).
- Cascading/force-delete options (e.g. "delete this unit AND everything
  under it") — explicitly out of scope; this plan only prevents the silent
  orphaning, it does not add a new bulk-delete capability.

## Git workflow

- Branch: `advisor/006-guard-unit-kerja-delete`
- Commit message style: conventional commits (e.g. `fix(unit-kerja): reject delete when active children or pegawai still reference the unit`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Add the dependency-check method to the interface

In `src/core/repositories/IUnitKerjaRepository.ts`, add:

```ts
export interface UnitKerjaDependents {
  hasChildUnit: boolean;
  hasPegawai: boolean;
}
```

and add to the `IUnitKerjaRepository` interface:

```ts
findActiveDependents(id: string): Promise<UnitKerjaDependents>;
```

**Verify**: `pnpm type-check` → will fail at this point (expected — the
Prisma implementation doesn't implement it yet). Continue to Step 2 before
verifying again.

### Step 2: Implement the check in the Prisma repository

In `PrismaUnitKerjaRepository.ts`, add:

```ts
async findActiveDependents(id: string): Promise<UnitKerjaDependents> {
  const [childUnit, pegawai] = await Promise.all([
    this.prisma.unitKerja.findFirst({
      where: { parentId: id, deletedAt: null },
      select: { id: true },
    }),
    this.prisma.pegawai.findFirst({
      where: { unitKerjaId: id, deletedAt: null },
      select: { id: true },
    }),
  ]);
  return { hasChildUnit: childUnit !== null, hasPegawai: pegawai !== null };
}
```

Check this file's existing imports for `UnitKerjaDependents` — add it to the
existing `import { ... } from "@/core/repositories/IUnitKerjaRepository"`
line rather than a new import statement.

**Verify**: `pnpm type-check` → exit 0 (interface now fully implemented).

### Step 3: Call the guard from the use case

In `DeleteUnitKerja.ts`:

```diff
  import { IUnitKerjaRepository } from "@/core/repositories/IUnitKerjaRepository";
- import { NotFoundError } from "@/core/errors/domain-error";
+ import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
  import type { DomainError } from "@/core/errors/domain-error";
  import { err, ok, type Result } from "@/shared-kernel/result";

  export class DeleteUnitKerja {
    constructor(private readonly repo: IUnitKerjaRepository) {}

    async execute(id: string): Promise<Result<void, DomainError>> {
      const existing = await this.repo.findById(id);
      if (!existing) {
        return err(new NotFoundError(`Unit kerja dengan id "${id}" tidak ditemukan`));
      }

+     const dependents = await this.repo.findActiveDependents(id);
+     if (dependents.hasChildUnit || dependents.hasPegawai) {
+       const blockers: string[] = [];
+       if (dependents.hasChildUnit) blockers.push("unit kerja anak");
+       if (dependents.hasPegawai) blockers.push("pegawai");
+       return err(new ConflictError(
+         `Unit kerja tidak bisa dihapus — masih memiliki ${blockers.join(" dan ")} yang aktif.`
+       ));
+     }
+
      await this.repo.delete(id);
      return ok(undefined);
    }
  }
```

**Verify**: `pnpm type-check` → exit 0.

### Step 4: Confirm ConflictError maps to a sensible HTTP status

Before writing tests, check `src/interface-adapters/http/with-error-mapping.ts`
(or wherever `mapErrorToHttp` lives) to confirm `ConflictError` already maps
to `409`. This mapping should already exist (it's used by
`FinalisasiPeriodePerencanaan`/`RealisasiRencanaPenugasan` elsewhere in this
codebase) — if it's missing, that's a pre-existing gap outside this plan's
scope; report it rather than adding error-mapping logic here.

**Verify**: You can point to the file:line where `ConflictError` → `409` is
mapped.

### Step 5: Write tests

Create `tests/delete-unit-kerja-guard.test.ts`, following
`tests/kepala-satker.test.ts`'s fake-repository pattern.

Cases to cover:
1. Deleting a unit with no child units and no pegawai → succeeds (`ok`).
2. Deleting a unit with an active child unit → returns `err(ConflictError)`,
   delete is never called on the fake repo (assert the fake's `delete` spy
   was not invoked).
3. Deleting a unit with an active pegawai assigned → same as case 2.
4. Deleting a unit with BOTH an active child unit and an active pegawai →
   `err(ConflictError)` whose message mentions both blockers.
5. Deleting a unit whose only child/pegawai references are already
   soft-deleted (`deletedAt` set) → succeeds (confirms the guard only
   counts *active* dependents, matching `findActiveDependents`'s
   `deletedAt: null` filter).

**Verify**: `pnpm test -- delete-unit-kerja-guard` → all 5 cases pass.

## Test plan

- New file: `tests/delete-unit-kerja-guard.test.ts` — 5 cases as listed in
  Step 5, using a fake `IUnitKerjaRepository` (pattern: `tests/kepala-satker.test.ts`).
- No existing test should need modification — this is purely additive
  (a new rejection path; the existing successful-delete path is unchanged
  for the case with no dependents).
- Verification: `pnpm test` → all pass, including the 5 new cases.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0; `tests/delete-unit-kerja-guard.test.ts` exists
      with the 5 cases above and all pass
- [ ] `pnpm lint` exits 0
- [ ] `grep -n "findActiveDependents" src/core/repositories/IUnitKerjaRepository.ts src/infrastructure/database/repositories/PrismaUnitKerjaRepository.ts src/core/use-cases/unit-kerja/DeleteUnitKerja.ts` shows the method declared, implemented, and called in all three files
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `ConflictError` does not already map to a 4xx HTTP status in the
  error-mapping layer (Step 4) — report this gap rather than adding new
  error-mapping logic under this plan's scope.
- Any existing test that currently deletes a `UnitKerja` with dependents
  (child unit or pegawai) starts failing after this change — this would
  mean some existing flow relies on the old silent-orphan behavior;
  report it rather than loosening the guard to keep that test green.
- The `DeleteUnitKerja.ts` or `PrismaUnitKerjaRepository.ts` content doesn't
  match "Current state" (drift since this plan was written).

## Maintenance notes

- If a future requirement needs cascading delete (e.g. "archive this unit
  and everything under it in one action"), that is a new, explicit use case
  — do not repurpose this guard to allow it; the guard's whole point is
  that deletion with live dependents must be an explicit, deliberate
  decision, not a side effect of a generic delete call.
- If `UnitKerja` gains other referencing entities in the future (e.g. a
  `TimKerja` module, per the direction findings in this audit), extend
  `findActiveDependents` to check those tables too — the pattern
  (`Promise.all` of `findFirst` existence checks, `deletedAt: null` filter)
  generalizes directly.
