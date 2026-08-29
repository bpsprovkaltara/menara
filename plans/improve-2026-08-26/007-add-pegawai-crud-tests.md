# Plan 007: Add test coverage for Pegawai CRUD use cases and routes

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/core/use-cases/pegawai/CreatePegawai.ts src/core/use-cases/pegawai/GetPegawai.ts src/core/use-cases/pegawai/ListPegawai.ts src/core/use-cases/pegawai/UpdatePegawai.ts src/core/use-cases/pegawai/DeletePegawai.ts "src/app/api/v1/pegawai"`
> If any of these changed since this plan was written, compare the "Current
> state" excerpts below against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: tests
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`Pegawai` (employee record) is the central entity of this civil-service HR
system — every other module (ABK, PAK, promotion, mutasi, tugas belajar,
dashboard) reads or references it. Confirmed by direct grep across all 61
files under `tests/`: none of `CreatePegawai.ts`, `GetPegawai.ts`,
`ListPegawai.ts`, `UpdatePegawai.ts`, or `DeletePegawai.ts` appear in any
test file, and neither do the HTTP routes at `src/app/api/v1/pegawai/route.ts`
and `src/app/api/v1/pegawai/[id]/route.ts`. Only `KesehatanDataPegawai`
(data-quality check) and `SyncPegawaiFromExcel` (bulk import) plus the
sync/outbox pipeline are currently tested in this directory.

This means a regression in create/update/delete validation, NIP/kinaraUserId
uniqueness handling, or soft-delete interaction would not be caught by
`pnpm test` today. This plan adds that coverage, following the two test
patterns already established in this repo: a use-case-level test against a
fake repository (`tests/kepala-satker.test.ts`), and a route-contract test
mocking the composition layer (`tests/unit-kerja-kepala-routes.test.ts`).

## Current state

- `src/core/use-cases/pegawai/CreatePegawai.ts` (full file):
  ```ts
  export class CreatePegawai {
    constructor(private readonly repo: IPegawaiRepository) {}

    async execute(input: CreatePegawaiInput): Promise<Result<Pegawai, DomainError>> {
      const existingByNip = await this.repo.findByNip(input.nip);
      if (existingByNip) {
        return err(new ConflictError(`Pegawai dengan NIP "${input.nip}" sudah terdaftar`));
      }

      if (input.kinaraUserId) {
        const existingByKinaraId = await this.repo.findByKinaraUserId(input.kinaraUserId);
        if (existingByKinaraId) {
          return err(new ConflictError(`Pegawai dengan kinaraUserId "${input.kinaraUserId}" sudah terdaftar`));
        }
      }

      const dto: CreatePegawaiDTO = { /* maps CreatePegawaiInput -> CreatePegawaiDTO with defaults:
        id: randomUUID(), kinaraUserId: input.kinaraUserId ?? null, role: input.role ?? OrganizationRole.PEGAWAI,
        status: input.status ?? StatusPegawai.AKTIF, and all other optional fields ?? null */ };

      return ok(await this.repo.create(dto));
    }
  }
  ```
- `src/core/use-cases/pegawai/GetPegawai.ts` (full file): has `execute(id)`
  (404 via `NotFoundError` if not found) and `executeByNip(nip)` (same
  404 behavior, looked up by NIP instead of id).
- `src/core/use-cases/pegawai/ListPegawai.ts` (full file): `execute(filter =
  {})` returns `ok({ data, total })` from `repo.findAll(filter)` — no
  validation, straight passthrough. `executeByIds(ids)` similarly
  passes through to `repo.findByIds(ids)`.
- `src/core/use-cases/pegawai/UpdatePegawai.ts` (full file): checks
  existence (`NotFoundError` if missing), then calls `repo.update(id,
  data)`. Note the dead code at lines 13-15 — an `if (data.email && ...) {
  // Email uniqueness is enforced at DB level; let Prisma throw on conflict
  }` block with an empty body; this is intentional (comment explains DB
  enforces it) — do not "fix" this by adding logic inside it, it's not a bug,
  just document it's expected in your test (a duplicate-email update should
  surface as whatever Prisma/the repository throws, not a domain-level
  `ConflictError` from this use case).
- `src/core/use-cases/pegawai/DeletePegawai.ts` (full file): checks
  existence (`NotFoundError` if missing), then calls `repo.delete(id)`
  (soft delete, per repository convention elsewhere in this codebase).
- `src/core/repositories/IPegawaiRepository.ts` — read the full file
  yourself before writing the fake repository; it declares `findById`,
  `findByNip`, `findByKinaraUserId`, `findByIds`, `findAll`, `create`,
  `update`, `delete`, plus the `CreatePegawaiDTO`/`UpdatePegawaiDTO`/
  `PegawaiFilter` shapes referenced above.
- `src/app/api/v1/pegawai/route.ts` (full file): `GET` requires
  `requireRole([SUPER_ADMIN, ADMIN])`, parses query via
  `listPegawaiSchema.safeParse`, calls `resolveListPegawaiUseCase()`,
  returns `ok(data.map(p => p.toJSON()), { total })`. `POST` requires
  `requireWrite()`, validates body via `createPegawaiSchema`, calls
  `resolveCreatePegawaiUseCase()`, returns `created(pegawai.toJSON())`.
- `src/app/api/v1/pegawai/[id]/route.ts` (full file): `GET` requires
  `requireRole([SUPER_ADMIN, ADMIN])`. `PATCH` requires `requireWrite()`,
  validates via `updatePegawaiSchema`. `DELETE` requires
  `requireRole([SUPER_ADMIN, ADMIN])`, returns `noContent()`.
- Test pattern references (read both before writing):
  - `tests/kepala-satker.test.ts` — use-case-level test against a
    hand-written fake repository (`fakeRepo()` helper returning an object
    literal satisfying the interface).
  - `tests/unit-kerja-kepala-routes.test.ts` — route-contract test using
    `vi.hoisted`, `vi.mock("@/shared/lib/authz", ...)`,
    `vi.mock("@/application/composition/...", ...)`, then importing and
    invoking the route's exported HTTP method handlers directly with a
    constructed `NextRequest`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including new tests |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should create):
- `tests/pegawai-crud.test.ts` — use-case-level tests (fake repository)
- `tests/pegawai-routes.test.ts` — route-contract tests (mocked composition
  layer)

**Out of scope** (do NOT touch, even though they look related):
- `src/core/use-cases/pegawai/*.ts` — this is a test-only plan; do not
  "fix" the dead-code block in `UpdatePegawai.ts` (it's intentional, see
  "Current state") or change any use-case behavior.
- `src/app/api/v1/pegawai/**` — no route changes.
- `tests/pegawai-sync*.test.ts`, `tests/pegawai-form-shared.test.ts` — these
  already exist and cover different surfaces (sync/outbox, form helpers);
  do not modify them, only add the two new files above.
- `src/core/use-cases/pegawai/SyncPegawaiFromExcel.ts` and
  `KesehatanDataPegawai.ts` — already tested elsewhere; out of scope here.

## Git workflow

- Branch: `advisor/007-add-pegawai-crud-tests`
- Commit message style: conventional commits (e.g. `test(pegawai): add CRUD use-case and route coverage`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Read the interface and both pattern files in full

Before writing anything, read:
- `src/core/repositories/IPegawaiRepository.ts` in full (for the fake's
  exact method signatures and DTO shapes)
- `tests/kepala-satker.test.ts` in full (for the fake-repo test structure)
- `tests/unit-kerja-kepala-routes.test.ts` in full (for the route-mocking
  structure)

**Verify**: You can describe, in your own words, the shape of
`CreatePegawaiDTO` and `UpdatePegawaiDTO`, and name the exact mocking calls
`tests/unit-kerja-kepala-routes.test.ts` uses for `@/shared/lib/authz` and
`@/application/composition/*`.

### Step 2: Write `tests/pegawai-crud.test.ts`

Build a `fakePegawaiRepo()` helper (mirroring `tests/kepala-satker.test.ts`'s
`fakeRepo()` style) backed by an in-memory array, implementing every method
on `IPegawaiRepository`. Cover:

**CreatePegawai**:
1. Happy path: no existing pegawai with the given NIP or kinaraUserId →
   `ok(Pegawai)`, and the fake's `create` was called with a DTO whose
   `id` is a valid UUID and whose optional fields default to `null` when
   omitted from the input.
2. Duplicate NIP → `err(ConflictError)`, fake's `create` never called.
3. Duplicate `kinaraUserId` (when provided) → `err(ConflictError)`, fake's
   `create` never called.
4. `kinaraUserId` omitted entirely → the `findByKinaraUserId` duplicate
   check is skipped (fake's `findByKinaraUserId` spy not invoked), create
   proceeds.

**GetPegawai**:
5. `execute(id)` — found → `ok(Pegawai)`; not found → `err(NotFoundError)`.
6. `executeByNip(nip)` — found → `ok(Pegawai)`; not found →
   `err(NotFoundError)`.

**ListPegawai**:
7. `execute(filter)` — passes the filter through to `repo.findAll` unchanged
   and returns `ok({ data, total })` from whatever the fake returns
   (confirms it's a pure passthrough, no hidden validation).
8. `executeByIds(ids)` — passes through to `repo.findByIds` and wraps the
   array result in `ok(...)`.

**UpdatePegawai**:
9. Happy path: existing pegawai found → `ok(Pegawai)` with `repo.update`
   called with the given `id` and `data`.
10. Not found → `err(NotFoundError)`, fake's `update` never called.
11. Updating `email` to a value that differs from the existing one → still
    calls `repo.update` (confirms the dead-code block is genuinely a no-op
    and doesn't block the update — this documents the existing intentional
    behavior, it does not change it).

**DeletePegawai**:
12. Happy path: existing pegawai found → `ok(undefined)`, `repo.delete`
    called with the given `id`.
13. Not found → `err(NotFoundError)`, fake's `delete` never called.

**Verify**: `pnpm test -- pegawai-crud` → all 13 cases pass.

### Step 3: Write `tests/pegawai-routes.test.ts`

Following `tests/unit-kerja-kepala-routes.test.ts`'s structure: mock
`@/shared/lib/authz` (stub `requireRole` and `requireWrite`) and
`@/application/composition/pegawai` (stub each `resolve*UseCase` to return
an object with a `execute`/`executeByNip`/`executeByIds` mock), then import
and invoke the route handlers directly.

Cover:
1. `GET /api/v1/pegawai` — `requireRole` is called with
   `[SUPER_ADMIN, ADMIN]`; a successful list use-case result maps to `200`
   with `{ data: [...], total }`.
2. `GET /api/v1/pegawai` with invalid query params (fails
   `listPegawaiSchema.safeParse`) → `400` with a validation error envelope,
   use case never invoked.
3. `POST /api/v1/pegawai` — `requireWrite` is called; valid body → `201`
   with the created pegawai's JSON.
4. `POST /api/v1/pegawai` with invalid body (fails `createPegawaiSchema`)
   → `400`, use case never invoked.
5. `POST /api/v1/pegawai` where the use case returns
   `err(ConflictError(...))` (duplicate NIP) → the route surfaces the
   mapped error status (confirm via `withErrorMapping`'s existing behavior
   for `ConflictError` — check what status it maps to, likely `409`, and
   assert that exact status; do not assume without checking).
6. `GET /api/v1/pegawai/[id]` — `requireRole` called with
   `[SUPER_ADMIN, ADMIN]`; found → `200`; use case returns
   `err(NotFoundError)` → mapped 404 status.
7. `PATCH /api/v1/pegawai/[id]` — `requireWrite` called; valid body →
   `200` with updated JSON; invalid body → `400`, use case never invoked.
8. `DELETE /api/v1/pegawai/[id]` — `requireRole` called with
   `[SUPER_ADMIN, ADMIN]`; success → `204` no content.

**Verify**: `pnpm test -- pegawai-routes` → all 8 cases pass.

## Test plan

- New file: `tests/pegawai-crud.test.ts` — 13 cases (Step 2).
- New file: `tests/pegawai-routes.test.ts` — 8 cases (Step 3).
- No existing test file is modified.
- Verification: `pnpm test` → all pass, including the 21 new cases across
  both files.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0; `tests/pegawai-crud.test.ts` (13 cases) and
      `tests/pegawai-routes.test.ts` (8 cases) all pass
- [ ] `pnpm lint` exits 0
- [ ] No files outside `tests/pegawai-crud.test.ts` and
      `tests/pegawai-routes.test.ts` are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `IPegawaiRepository`'s actual method signatures don't match what's
  described in "Current state" (drift since this plan was written) — fix
  your fake to match the real interface, but if the mismatch suggests the
  use cases themselves changed behavior, report it instead of guessing.
- `withErrorMapping`'s actual status code for `ConflictError` or
  `NotFoundError` is not what you assumed — look it up and use the real
  value; don't hardcode a guess into the test.
- Any of the 5 CRUD use-case files contain logic not described above (this
  plan was written from a full read of each file, but re-confirm against
  live code per the drift check).

## Maintenance notes

- This plan intentionally does not test `SyncPegawaiFromExcel.ts` (already
  covered elsewhere) or add integration-level (real-database) tests — the
  fake-repository unit tests here are sufficient to catch validation/DTO-
  mapping regressions; if a future change needs to verify actual Prisma
  query behavior (e.g. a new uniqueness constraint), that's a separate,
  database-backed integration test, following
  `tests/pegawai-outbox-concurrency.integration.test.ts`'s gating pattern.
- If `CreatePegawaiInput`/`UpdatePegawaiDTO` gain new required fields in the
  future, the fake repository and test fixtures in `tests/pegawai-crud.test.ts`
  will need updating in lockstep — this is a normal maintenance cost of
  fake-repository tests, not a design flaw.
