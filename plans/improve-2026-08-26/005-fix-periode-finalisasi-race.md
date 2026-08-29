# Plan 005: Close the TOCTOU race in periode-perencanaan finalisasi that corrupts audit attribution

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/periode-perencanaan/FinalisasiPeriodePerencanaan.ts src/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository.ts src/core/repositories/IPeriodePerencanaanRepository.ts`
> If any of these changed since this plan was written, compare the "Current
> state" excerpts below against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (same fix pattern as `plans/004-fix-rencana-realisasi-race.md`, can be done independently or right after it)
- **Category**: bug
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`FinalisasiPeriodePerencanaan.execute()` checks `periode.finalisasiPada !==
null` in application code, then calls `repo.finalisasi(periode.id, ...)`.
The Prisma implementation's write is a plain `update({ where: { id } })`
with no `finalisasiPada: null` in the `where` clause. Two concurrent
finalize calls on the same periode (two admins acting near-simultaneously,
or a client retry) can both pass the application-level check before either
transaction commits, and both write — the last write silently overwrites
`finalisasiOlehId`, meaning the system records the wrong person as having
finalized the period. This is an audit-integrity defect: finalisasi exists
specifically to lock a period as an immutable baseline with a recorded
"who did this," and a race here makes that record factually wrong with no
error ever surfaced.

The fix is the identical compare-and-swap pattern as
`plans/004-fix-rencana-realisasi-race.md` — a guarded `updateMany` with a
`count` check, replacing the plain `update`.

## Current state

- `src/core/use-cases/periode-perencanaan/FinalisasiPeriodePerencanaan.ts`
  (full file):
  ```ts
  import { IPeriodePerencanaanRepository } from "@/core/repositories/IPeriodePerencanaanRepository";
  import { PeriodePerencanaan } from "@/core/entities/PeriodePerencanaan";
  import { ConflictError, NotFoundError } from "@/core/errors/domain-error";
  import type { DomainError } from "@/core/errors/domain-error";
  import { err, ok, type Result } from "@/shared-kernel/result";
  import { EnsurePeriodePerencanaanAktifDanBerikutnya } from "./EnsurePeriodePerencanaanAktifDanBerikutnya";

  export interface FinalisasiPeriodePerencanaanInput {
    periodeId: string;
    olehId: string;
  }

  export class FinalisasiPeriodePerencanaan {
    constructor(
      private readonly repo: IPeriodePerencanaanRepository,
      private readonly ensureUseCase: EnsurePeriodePerencanaanAktifDanBerikutnya,
      private readonly clock: () => Date = () => new Date()
    ) {}

    async execute(
      input: FinalisasiPeriodePerencanaanInput
    ): Promise<Result<PeriodePerencanaan, DomainError>> {
      const periode = await this.repo.findById(input.periodeId);
      if (!periode) {
        return err(new NotFoundError(`Periode dengan id "${input.periodeId}" tidak ditemukan`));
      }

      if (periode.finalisasiPada !== null) {
        return err(new ConflictError("Periode ini sudah difinalisasi."));   // <-- check
      }

      const active = await this.repo.findActive();
      if (active?.id !== periode.id) {
        return err(new ConflictError(
          "Hanya periode aktif (paling awal yang belum final) yang bisa difinalisasi."
        ));
      }

      const finalized = await this.repo.finalisasi(periode.id, input.olehId, this.clock()); // <-- act, no compare-and-swap

      await this.ensureUseCase.execute();

      return ok(finalized);
    }
  }
  ```
- `src/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository.ts`
  — the `finalisasi()` method (full body):
  ```ts
  async finalisasi(
    id: string,
    olehId: string,
    pada: Date
  ): Promise<PeriodePerencanaan> {
    const raw = await withPrismaErrorMapping(() =>
      this.prisma.periodePerencanaan.update({
        where: { id },                          // <-- no finalisasiPada:null guard
        data: { finalisasiPada: pada, finalisasiOlehId: olehId },
      })
    );
    return mapToEntity(raw);
  }
  ```
- `IPeriodePerencanaanRepository.ts` declares:
  ```ts
  finalisasi(id: string, olehId: string, pada: Date): Promise<PeriodePerencanaan>;
  ```
  This signature does not change — the fix throws `ConflictError` from
  inside this method when the compare-and-swap fails.
- `ConflictError` is already imported and used in this same repository file
  area's use case (`FinalisasiPeriodePerencanaan.ts` above already imports
  it) — the repository file will need its own import if not already
  present; check `PrismaPeriodePerencanaanRepository.ts`'s existing imports
  first.
- Existing test file `tests/periode-perencanaan.test.ts` — read this first;
  it already tests `FinalisasiPeriodePerencanaan` with a fake repository and
  an injected clock (`() => new Date(...)`). Model your new race-condition
  test's setup on this file's existing fixtures/entity-construction helpers
  rather than rebuilding them from scratch.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including new tests |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository.ts`
- A new test file, e.g. `tests/periode-finalisasi-race.test.ts`

**Out of scope** (do NOT touch, even though they look related):
- `src/core/use-cases/periode-perencanaan/FinalisasiPeriodePerencanaan.ts` —
  the use case's checks stay as-is; the fix belongs in the repository write.
- `IPeriodePerencanaanRepository.ts` — signature unchanged.
- `EnsurePeriodePerencanaanAktifDanBerikutnya.ts` — not touched by this
  plan; it's called after `finalisasi()` succeeds and is unrelated to the
  race itself.

## Git workflow

- Branch: `advisor/005-fix-periode-finalisasi-race`
- Commit message style: conventional commits (e.g. `fix(periode-perencanaan): close TOCTOU race in finalisasi via compare-and-swap`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Replace the unconditional update with a guarded updateMany

In `PrismaPeriodePerencanaanRepository.ts`:

```diff
  async finalisasi(
    id: string,
    olehId: string,
    pada: Date
  ): Promise<PeriodePerencanaan> {
    const raw = await withPrismaErrorMapping(() =>
-     this.prisma.periodePerencanaan.update({
-       where: { id },
-       data: { finalisasiPada: pada, finalisasiOlehId: olehId },
-     })
+     this.prisma.$transaction(async (tx) => {
+       const { count } = await tx.periodePerencanaan.updateMany({
+         where: { id, finalisasiPada: null },
+         data: { finalisasiPada: pada, finalisasiOlehId: olehId },
+       });
+       if (count === 0) {
+         throw new ConflictError("Periode ini sudah difinalisasi oleh proses lain.");
+       }
+       return tx.periodePerencanaan.findUniqueOrThrow({ where: { id } });
+     })
    );
    return mapToEntity(raw);
  }
  ```

Note: `updateMany` does not return the updated row, so the guarded write is
wrapped in a `$transaction` that re-reads the row via
`findUniqueOrThrow` after confirming `count === 1`, to preserve this
method's existing return type (`Promise<PeriodePerencanaan>`). Add the
`ConflictError` import if not already present in this file (check the
file's existing imports before adding a duplicate).

**Verify**: `pnpm type-check` → exit 0.

### Step 2: Write a test proving the race is closed

Create `tests/periode-finalisasi-race.test.ts`. Like Plan 004, this race is
specifically about database-level compare-and-swap, so it needs a real
`menara_test` database — follow
`tests/pegawai-outbox-concurrency.integration.test.ts`'s
`describe.runIf(databaseUrl)` gating pattern (localhost + exact name
`menara_test`).

Test case: seed one `PeriodePerencanaan` row (not yet finalized), then fire
two concurrent `repo.finalisasi(id, olehIdA, ...)` /
`repo.finalisasi(id, olehIdB, ...)` calls with different `olehId` values via
`Promise.allSettled` — assert exactly one resolves and one rejects with
`ConflictError`, and assert the row's final `finalisasiOlehId` matches
whichever call actually won (query it back and confirm it equals one of
`olehIdA`/`olehIdB`, consistent with which promise resolved).

If you cannot reach a `menara_test` database, write the test but report
explicitly that it could not be executed — do not claim it passed.

**Verify**: `pnpm test -- periode-finalisasi-race` → passes (if a test
database is reachable).

### Step 3: Confirm existing periode-perencanaan tests still pass

**Verify**: `pnpm test -- periode-perencanaan` → all existing tests in
`tests/periode-perencanaan.test.ts` still pass unchanged.

## Test plan

- New file: `tests/periode-finalisasi-race.test.ts` — integration test
  (real Postgres) proving two concurrent `finalisasi()` calls on the same
  periode result in exactly one success and one `ConflictError`.
- Existing `tests/periode-perencanaan.test.ts` must continue to pass
  unchanged.
- Verification: `pnpm test` → all pass, or the new race test explicitly
  flagged as unexecuted if no test database was reachable.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0
- [ ] `pnpm lint` exits 0
- [ ] `tests/periode-finalisasi-race.test.ts` exists, and either passed or
      is explicitly flagged as unexecuted in the final report
- [ ] `grep -n "periodePerencanaan.update({" src/infrastructure/database/repositories/PrismaPeriodePerencanaanRepository.ts` inside the `finalisasi()` method returns no matches (confirms the plain `update` was replaced)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The `finalisasi()` method body doesn't match what's shown in "Current
  state" (drift since this plan was written).
- You cannot reach any Postgres database to run the integration test —
  write it anyway, report the limitation explicitly.
- Wrapping the write in `$transaction` + `findUniqueOrThrow` changes
  behavior for any existing passing test — report it rather than loosening
  the guard.

## Maintenance notes

- Same pattern as `plans/004-fix-rencana-realisasi-race.md` — any future
  write path that sets `finalisasiPada` must use the guarded
  `updateMany`-plus-count-check pattern, not a plain `update`.
- If this codebase later centralizes a `compareAndSwapUpdate` helper (e.g.
  after both Plan 004 and this plan land, someone notices the duplicated
  transaction-wrapping pattern), that refactor should be its own follow-up,
  not bundled into either race-fix plan.
