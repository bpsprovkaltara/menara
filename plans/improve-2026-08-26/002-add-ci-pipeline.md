# Plan 002: Add a CI pipeline enforcing lint, type-check, and tests on every PR

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- package.json .github/`
> If `.github/workflows/` already exists on the current branch (someone else
> added CI since this plan was written), STOP — do not overwrite an existing
> pipeline; report what you found instead.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none (but should land early — every other plan's
  verification benefits from having this in place)
- **Category**: dx
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

There is no `.github/workflows/` directory anywhere in this repo — confirmed
by direct check. `pnpm lint`, `pnpm type-check`, and `pnpm test` are real,
working local commands (verified in `package.json`), but nothing runs them
automatically before code lands on `main`. This means a broken build, a
failing test, or a type error can merge undetected until someone happens to
run the commands by hand. This is the single cheapest, highest-unblocking
fix in the whole audit — every other plan's "done criteria" already assumes
these commands pass; a CI gate is what keeps them passing after the plan is
merged, not just at merge time.

Separately: `tests/pegawai-outbox-concurrency.integration.test.ts` uses
`describe.runIf(databaseUrl)` gated on a `DATABASE_URL` pointing at
`localhost`/`menara_test`. Without that env var set, the whole suite is
silently skipped and `pnpm test` reports it as passing with zero indication
anything was skipped — this test verifies the sync outbox's core correctness
property (no out-of-order cursor commits), so a CI run that can't reach it is
worse than no CI at all for that one property. This plan wires a Postgres
service into CI specifically so that test actually runs.

## Current state

- No `.github/` directory exists (confirmed: `find .github` → "No such file or directory").
- `package.json` scripts (verified):
  - `"lint": "eslint"`
  - `"type-check": "tsc --noEmit"`
  - `"test": "vitest run"`
  - `"test:sync:concurrency": "vitest run tests/pegawai-outbox-concurrency.integration.test.ts"`
  - `"test:sync:coverage": "vitest run --config vitest.sync.config.ts --coverage"`
  - `"db:generate": "prisma generate"`, `"db:migrate": "prisma migrate dev"` — NOT to be run in CI as-is; CI needs `prisma migrate deploy` against a disposable test database, not `migrate dev` (which can prompt interactively).
- `packageManager` is pinned in `package.json`: `"pnpm@10.30.0+sha512...."` — CI must use this exact pnpm version (via `pnpm/action-setup`'s `version` input reading from `package.json`, or `corepack enable`).
- `tests/pegawai-outbox-concurrency.integration.test.ts:6-17` reads a
  `DATABASE_URL` and gates the whole suite with `describe.runIf`, requiring
  the resolved host to be `localhost`/`127.0.0.1` and the database name to be
  exactly `menara_test` (per `AGENTS.md`'s stated invariant — integration
  tests only ever point at `menara_test`, never a shared or production DB).
- No existing CI config to model this on (first CI pipeline in the repo) —
  base this on standard GitHub Actions + pnpm + Postgres-service patterns.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Install | `pnpm install --frozen-lockfile` | exit 0 |
| Lint | `pnpm lint` | exit 0 |
| Typecheck | `pnpm type-check` | exit 0 |
| Unit tests | `pnpm test` | all pass |
| DB migrate (CI only, against service container) | `pnpm exec prisma migrate deploy` | exit 0 |
| Sync concurrency test | `pnpm test:sync:concurrency` | passes (was previously silently skipped locally without a DB) |
| Sync coverage gate | `pnpm test:sync:coverage` | exit 0, thresholds met |

## Scope

**In scope** (the only files you should create/modify):
- `.github/workflows/ci.yml` (new file)

**Out of scope** (do NOT touch, even though they look related):
- `package.json` scripts — do not rename or add new npm scripts; the
  workflow should call the exact existing script names.
- Branch protection rules on GitHub (repo settings, not a file in this
  repo) — this plan only adds the workflow file; enabling "required status
  check" on `main` is a manual step for the repo owner to do afterward,
  outside this plan's scope (it requires GitHub admin access this executor
  does not have).
- `prisma/seed.ts` / any seed data — CI only needs `migrate deploy` to apply
  schema, not seeded data, unless a specific test requires it (none of the
  named test commands do).

## Git workflow

- Branch: `advisor/002-add-ci-pipeline`
- Commit message style: conventional commits (e.g. `chore(ci): add GitHub Actions pipeline for lint/type-check/test`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Create the workflow file

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  pull_request:
  push:
    branches: [main]

jobs:
  build-and-test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_USER: menara
          POSTGRES_PASSWORD: menara
          POSTGRES_DB: menara_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    env:
      DATABASE_URL: postgresql://menara:menara@localhost:5432/menara_test

    steps:
      - uses: actions/checkout@v4

      - uses: pnpm/action-setup@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Lint
        run: pnpm lint

      - name: Type-check
        run: pnpm type-check

      - name: Apply migrations to test database
        run: pnpm exec prisma migrate deploy

      - name: Generate Prisma client
        run: pnpm db:generate

      - name: Unit tests
        run: pnpm test

      - name: Sync outbox concurrency test
        run: pnpm test:sync:concurrency

      - name: Sync coverage gate
        run: pnpm test:sync:coverage
```

Notes on choices in this file (do not deviate without a reason):
- `node-version: 22` matches the repo's stated image-deployment Node version
  (per `CLAUDE.md`: "Node >=20 (image deployment Node 22)").
- `pnpm/action-setup@v4` with no explicit `version:` reads the pinned
  version from `package.json`'s `packageManager` field automatically — do
  not hardcode a pnpm version number here, it would drift from the lockfile.
- The Postgres service's `POSTGRES_DB: menara_test` combined with
  `DATABASE_URL` pointing at `localhost:5432/menara_test` satisfies the
  `safeTestDatabaseUrl()` check in the concurrency test (localhost + exact
  name `menara_test`).

**Verify**: The file is valid YAML — `pnpm exec js-yaml .github/workflows/ci.yml`
if `js-yaml` is available as a dependency (it is, per `package.json`
overrides), otherwise any local YAML linter. If neither is available, a
careful manual re-read for indentation/syntax errors is the fallback.

### Step 2: Confirm every step in the workflow runs cleanly locally first

Before trusting the CI file, run each command it invokes on your own machine
in the same order, to catch anything that only works "by accident" locally
(e.g. an env var that happens to already be set in your shell):

**Verify**: `pnpm install --frozen-lockfile` → exit 0.
**Verify**: `pnpm lint` → exit 0.
**Verify**: `pnpm type-check` → exit 0.
**Verify**: `pnpm test` → all pass.

If you have a local Postgres reachable at `localhost` and are able to create
a database literally named `menara_test` for this check (per this repo's own
rule: integration tests only ever point at `menara_test`, never a shared or
production database) — set `DATABASE_URL` to it, then:

**Verify**: `pnpm exec prisma migrate deploy` → exit 0.
**Verify**: `pnpm test:sync:concurrency` → passes (not skipped).
**Verify**: `pnpm test:sync:coverage` → exit 0, coverage thresholds met.

If you do NOT have a local Postgres available, skip this local dry-run for
the last three commands and rely on the CI run itself (on the PR) to
validate them — note this explicitly in your final report rather than
silently skipping.

## Test plan

This plan does not add application tests — it wires existing test commands
into automation. There is nothing new to unit-test. The "test" for this plan
IS the CI run itself: after pushing the branch (if the operator has you open
a PR — see Git workflow, do not do this without explicit instruction), the
Actions tab should show the workflow running and every step green.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `.github/workflows/ci.yml` exists and is valid YAML
- [ ] Every command referenced in the workflow (`pnpm lint`, `pnpm type-check`,
      `pnpm test`) has been run locally and exits 0
- [ ] If a local Postgres was available: `pnpm test:sync:concurrency` and
      `pnpm test:sync:coverage` were also run locally and pass
- [ ] No files outside `.github/workflows/ci.yml` are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- `.github/workflows/` already exists (see drift check) — do not overwrite.
- Any of `pnpm lint` / `pnpm type-check` / `pnpm test` fails locally for
  reasons unrelated to this plan (a pre-existing failure) — report it as a
  blocker rather than silently fixing unrelated code under this plan's scope.
- You cannot get a local Postgres to validate the migrate/concurrency/coverage
  steps and are not confident the YAML is correct — say so explicitly in
  your report rather than claiming it was verified.

## Maintenance notes

- Enabling "require status checks to pass" as a branch protection rule on
  `main` is a manual GitHub repo-settings step for whoever has admin access —
  this plan only adds the workflow; it is not enforced until that setting is
  turned on.
- If a future plan adds `pnpm audit` or a security-scanning step to CI, add
  it as a new job/step in this same file rather than a second workflow file,
  to keep one place that defines "what must pass before merge."
- If the Postgres major version bundled in `prisma/schema.prisma`'s target
  or `docs/deployment.md`'s production Postgres version ever changes, update
  the `postgres:16` service image tag here to match — CI should test against
  the same major version production runs.
