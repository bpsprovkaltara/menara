# Plan 004: Close the TOCTOU race in rencana-penugasan realisasi that can double-assign an employee

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/rencana-penugasan/RealisasiRencanaPenugasan.ts src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository.ts src/core/repositories/IRencanaPenugasanRepository.ts prisma/schema.prisma`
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

`RealisasiRencanaPenugasan.execute()` checks `rencana.realisasiPada !==
null` in application code, then calls `repo.realisasi(...)`. The Prisma
implementation's final write is `tx.rencanaPenugasan.update({ where: { id:
input.id }, ... })` — the `where` clause does not also require
`realisasiPada: null`, so nothing at the database level prevents two
concurrent calls (double-click, a client retrying after a timeout, or two
admins acting on the same rencana) from both passing the initial
application-level check before either transaction commits. `penugasanJabatan`
also has no unique constraint preventing two "open" (`tglSelesai: null`)
rows for the same `pegawaiId`.

If this race is hit, two active `PenugasanJabatan` rows exist for one
employee. Downstream, ABK's workforce-snapshot classification
(`classifyWorkforceSnapshot`) treats more-than-one active assignment as a
"konflik" (conflict) bucket — the employee silently flips into that bucket
with no error ever surfaced to whoever triggered the double-realize, and
`rencanaPenugasan.realisasiPenugasanId` ends up pointing at whichever write
happened to finish last.

The fix follows the same compare-and-swap pattern already used elsewhere in
this codebase's soft-delete/status-transition code (see `updateMany` +
`count` check pattern): make the final `rencanaPenugasan` write conditional
on `realisasiPada: null` still holding at write time, and treat zero rows
affected as a conflict, not a silent no-op.

## Current state

- `src/core/use-cases/rencana-penugasan/RealisasiRencanaPenugasan.ts` (full
  file, relevant part):
  ```ts
  export class RealisasiRencanaPenugasan {
    constructor(
      private readonly repo: IRencanaPenugasanRepository,
      private readonly clock: () => Date = () => new Date()
    ) {}

    async execute(
      id: string
    ): Promise<Result<RealisasiRencanaPenugasanResult, DomainError>> {
      const rencana = await this.repo.findById(id);
      if (!rencana) {
        return err(new NotFoundError(`Rencana penugasan dengan id "${id}" tidak ditemukan`));
      }

      if (rencana.realisasiPada !== null) {
        return err(new ConflictError("Rencana ini sudah direalisasikan."));  // <-- check
      }

      if (rencana.pegawaiId === null) {
        return err(new ValidationError(
          "Slot pegawai baru tidak bisa direalisasikan otomatis — buat pegawainya " +
            "lebih dulu lewat alur pegawai biasa, lalu hapus rencana ini."
        ));
      }

      const pegawai = await this.repo.findPegawaiSummary(rencana.pegawaiId);
      if (!pegawai || pegawai.deletedAt !== null) {
        return err(new NotFoundError("Pegawai tidak ditemukan atau sudah dihapus."));
      }
      if (pegawai.status !== StatusPegawai.AKTIF) {
        return err(new ValidationError("Pegawai harus berstatus aktif untuk direalisasikan."));
      }

      let satkerFormasi: string | null = null;
      if (rencana.formasiJabatanId) {
        const formasi = await this.repo.findFormasiSummary(rencana.formasiJabatanId);
        if (!formasi || formasi.deletedAt !== null) {
          return err(new NotFoundError("Formasi jabatan tidak ditemukan."));
        }
        satkerFormasi = formasi.satkerId;
      }

      const tanggalEfektif = rencana.tanggalEfektif ?? new Date(Date.UTC(rencana.tahun, 0, 1));

      const { penugasanBaruId } = await this.repo.realisasi({           // <-- act, no compare-and-swap
        id: rencana.id,
        pegawaiId: rencana.pegawaiId,
        formasiJabatanId: rencana.formasiJabatanId,
        satkerFormasi,
        tanggalEfektif,
        realisasiPada: this.clock(),
      });

      return ok({ penugasanBaruId });
    }
  }
  ```
- `src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository.ts`
  — the `realisasi()` method (full body):
  ```ts
  async realisasi(
    input: RealisasiRencanaPenugasanInput
  ): Promise<RealisasiRencanaPenugasanOutput> {
    return withPrismaErrorMapping(() =>
      this.prisma.$transaction(async (tx) => {
        const aktif = await tx.penugasanJabatan.findFirst({
          where: { pegawaiId: input.pegawaiId, tglSelesai: null },
        });
        if (aktif) {
          const hariSebelum = new Date(input.tanggalEfektif);
          hariSebelum.setUTCDate(hariSebelum.getUTCDate() - 1);
          await tx.penugasanJabatan.update({
            where: { id: aktif.id },
            data: { tglSelesai: hariSebelum },
          });
        }

        let penugasanBaruId: string | null = null;
        if (input.formasiJabatanId) {
          const baru = await tx.penugasanJabatan.create({
            data: {
              formasiJabatanId: input.formasiJabatanId,
              pegawaiId: input.pegawaiId,
              statusPengisian: StatusPengisian.DEFINITIF,
              tglMulai: input.tanggalEfektif,
              tglSelesai: null,
            },
          });
          penugasanBaruId = baru.id;

          if (input.satkerFormasi) {
            const pegawaiRow = await tx.pegawai.findUniqueOrThrow({ where: { id: input.pegawaiId } });
            if (pegawaiRow.unitKerjaId !== input.satkerFormasi) {
              const updated = await tx.pegawai.update({
                where: { id: input.pegawaiId },
                data: { unitKerjaId: input.satkerFormasi },
              });
              await recordPegawaiChange(tx, updated, ChangeAction.UPSERT, "crud-api");
            }
          }
        }

        await tx.rencanaPenugasan.update({           // <-- THIS write needs the compare-and-swap
          where: { id: input.id },
          data: {
            realisasiPada: input.realisasiPada,
            realisasiPenugasanId: penugasanBaruId,
          },
        });

        return { penugasanBaruId };
      })
    );
  }
  ```
- `IRencanaPenugasanRepository.ts:91-93` declares:
  ```ts
  realisasi(
    input: RealisasiRencanaPenugasanInput
  ): Promise<RealisasiRencanaPenugasanOutput>;
  ```
  This signature does not need to change — the fix is internal to the
  Prisma implementation, throwing a `ConflictError` (imported from
  `@/core/errors/domain-error`, already used elsewhere in this same file's
  neighbors) when the compare-and-swap fails, rather than changing the
  return type.
- `ConflictError` is defined in `src/core/errors/domain-error.ts:56` and is
  already the error type this use case returns for the "already realized"
  case — reuse the same class for the race-detected case, for a consistent
  error code/message shape to callers.
- Test convention: `tests/kepala-satker.test.ts` shows the repo's pattern
  for testing a use case against a hand-written fake repository
  implementing the interface — model your new tests on this file's
  structure (`fakeRepo()` helper function building an object literal
  satisfying the interface).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including new tests |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository.ts`
- A new test file, e.g. `tests/rencana-penugasan-realisasi-race.test.ts`

**Out of scope** (do NOT touch, even though they look related):
- `src/core/use-cases/rencana-penugasan/RealisasiRencanaPenugasan.ts` — the
  use case's application-level check stays as-is (it's still correct as a
  fast-path rejection for the common case); the fix belongs in the
  repository's write, not the use case.
- `IRencanaPenugasanRepository.ts` — the interface signature does not
  change; `realisasi()` already returns a `Promise` that can reject with a
  `DomainError`, which is how errors already propagate elsewhere in this
  codebase (see how `NotFoundError`/`ValidationError` surface from other
  repo methods).
- The partial-unique-index option (adding `@@unique([pegawaiId], where:
  {tglSelesai: null})` to `PenugasanJabatan` in `prisma/schema.prisma`) is
  a defense-in-depth improvement, NOT required for this plan's done
  criteria — the compare-and-swap on `rencanaPenugasan.update` is the fix
  that actually closes this race (it's the row that records "has this been
  realized"). Do not add a migration under this plan unless explicitly
  asked; note it as a follow-up in "Maintenance notes" instead.

## Git workflow

- Branch: `advisor/004-fix-rencana-realisasi-race`
- Commit message style: conventional commits (e.g. `fix(rencana-penugasan): close TOCTOU race in realisasi via compare-and-swap`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Replace the unconditional update with a guarded updateMany

In `PrismaRencanaPenugasanRepository.ts`, change the final write inside
`realisasi()`:

```diff
- await tx.rencanaPenugasan.update({
-   where: { id: input.id },
-   data: {
-     realisasiPada: input.realisasiPada,
-     realisasiPenugasanId: penugasanBaruId,
-   },
- });
+ const { count } = await tx.rencanaPenugasan.updateMany({
+   where: { id: input.id, realisasiPada: null },
+   data: {
+     realisasiPada: input.realisasiPada,
+     realisasiPenugasanId: penugasanBaruId,
+   },
+ });
+ if (count === 0) {
+   throw new ConflictError("Rencana ini sudah direalisasikan oleh proses lain.");
+ }
```

Add the `ConflictError` import at the top of the file (check it isn't
already imported — this file currently imports from
`@/infrastructure/database/prisma/map-prisma-error` and
`@/core/services/pegawai-change-log`; add
`import { ConflictError } from "@/core/errors/domain-error";` alongside
those).

Note: because this throw happens *inside* the `$transaction` callback,
Prisma rolls back the entire transaction automatically — the
`penugasanJabatan.create()` and any `pegawai.update()` from earlier in the
same transaction are rolled back too, so no partial state is left behind
when the race is detected. Confirm this is still true by re-reading
Prisma's transaction-callback rollback behavior in
`node_modules/next/dist/docs/` is not relevant here (that's Next.js docs);
instead confirm via Prisma's own client behavior: a thrown error inside a
`prisma.$transaction(async (tx) => {...})` callback always rolls back —
this is standard interactive-transaction behavior, not something specific
to this repo, but verify it holds by writing the test in Step 2 and
observing that a losing concurrent call leaves no `PenugasanJabatan` row
behind.

**Verify**: `pnpm type-check` → exit 0 (confirms `ConflictError` import and
`updateMany`'s return type are used correctly).

### Step 2: Write a test that proves the race is closed

Create `tests/rencana-penugasan-realisasi-race.test.ts`. Since this repo's
existing unit tests use fake repositories (not a real Postgres transaction),
and the race is specifically about the *database-level* compare-and-swap,
this test needs to exercise the Prisma repository against a real
`menara_test` database — follow the pattern in
`tests/pegawai-outbox-concurrency.integration.test.ts` (uses
`describe.runIf(databaseUrl)` gated on `localhost`/`menara_test`, per this
repo's rule that integration tests only ever point at that exact database).

Test case: seed one `RencanaPenugasan` row (not yet realized) and its
prerequisite `Pegawai`/`FormasiJabatan` rows, then fire two concurrent
`repo.realisasi(...)` calls with `Promise.allSettled` — assert exactly one
resolves and one rejects with a `ConflictError`, and assert exactly one
`PenugasanJabatan` row exists for that `pegawaiId` afterward (not two).

If you cannot reach a `menara_test` database in your environment, write the
test but mark it clearly and report in your final summary that it could not
be run — do not claim it passed without executing it.

**Verify**: `pnpm test -- rencana-penugasan-realisasi-race` → passes (if a
`menara_test` database is reachable) — the losing call rejects with
`ConflictError`, and querying `penugasanJabatan` for the test `pegawaiId`
returns exactly one row.

### Step 3: Confirm the existing non-race test suite for this file still passes

**Verify**: `pnpm test -- rencana-penugasan` → all existing tests for this
module still pass unchanged (the happy-path realisasi behavior is
unchanged; only the failure mode for the race case is new).

## Test plan

- New file: `tests/rencana-penugasan-realisasi-race.test.ts` — integration
  test (real Postgres, gated like `tests/pegawai-outbox-concurrency.integration.test.ts`)
  proving two concurrent `realisasi()` calls on the same rencana result in
  exactly one success and one `ConflictError`, with exactly one
  `PenugasanJabatan` row created.
- Existing tests for `rencana-penugasan` (whichever cover the happy-path
  realisasi flow) must continue to pass unchanged — this is a pure
  additive-guard change.
- Verification: `pnpm test` → all pass, including the new race test (if a
  test database was reachable) or explicitly noted as unexecuted otherwise.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0
- [ ] `pnpm lint` exits 0
- [ ] `tests/rencana-penugasan-realisasi-race.test.ts` exists, and either
      passed (if a test database was reachable) or is explicitly flagged as
      unexecuted in the final report — never silently assumed passing
- [ ] `grep -n "rencanaPenugasan.update(" src/infrastructure/database/repositories/PrismaRencanaPenugasanRepository.ts` inside the `realisasi()` method returns no matches (confirms `update` was replaced with the guarded `updateMany`)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The `rencanaPenugasan.update` call at the location shown in "Current
  state" doesn't match what's actually in the file (drift since this plan
  was written).
- You cannot reach any Postgres database to write/run the integration test
  — write the test file anyway, but do not claim it passed; report this
  limitation explicitly.
- Adding the guarded `updateMany` causes any existing passing test to fail
  — this would mean some other code path relies on `realisasi()` succeeding
  even when `realisasiPada` is already set, which would be a deeper
  behavioral assumption this plan didn't anticipate; report it rather than
  loosening the guard to make the test pass.

## Maintenance notes

- A partial unique index — `@@unique([pegawaiId], where: { tglSelesai: null
  })` on `PenugasanJabatan` in `prisma/schema.prisma` — would add
  defense-in-depth at the schema level (this repo already uses this exact
  Prisma partial-unique-index pattern elsewhere: see `UnitKerja`'s
  `@@unique([code], where: { deletedAt: null })`). This plan did not add it
  because the `rencanaPenugasan` compare-and-swap is the row that actually
  gates "has this plan been realized," so it alone closes the race
  described here. A future plan could add the `PenugasanJabatan` index as
  a second line of defense against a *different* path creating a duplicate
  active assignment outside this use case.
- Anyone adding a new write path to `RencanaPenugasan.realisasiPada` in the
  future must use the same guarded-`updateMany`-plus-count-check pattern,
  not a plain `update` — otherwise this exact race reopens through the new
  path.
