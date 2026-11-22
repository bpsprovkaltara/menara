# Testing

Menara's testing facts. The universal rules (disposable DB, uniform accounts, headless
browser) are in the workspace `TESTING.md` and are not copied here.

## Lanes and commands

Menara's lanes: server-bun, e2e, docker (`TESTING.md` §2a). Server code is tested
in Bun with `bun test` (Menara's exception to workspace ADR 0001, see
ADR 0003); Playwright runs on Node 24 (`.node-version`).

| Tier | Command | Content |
|---|---|---|
| Fast, no services | `bun run check` | lint + typecheck + `test:unit` |
| Unit | `bun run test:unit` | lane `unit` (`scripts/test.ts`): all `tests/**/*.test.ts` except `*.integration.test.ts`, `bun test --isolate`; no DB/Redis/network |
| Integration | `bun run test:integration` | lane `integration`: `tests/**/*.integration.test.ts` against the worktree test DB, including sync outbox concurrency |
| Both | `bun run test` | unit + integration |
| CI gate | `bun run test:coverage` | unit + integration with coverage thresholds (`scripts/coverage-gate.ts`) |
| E2E | `bun run test:e2e` | Playwright, role-matrix smoke + axe (`E2E_SKIP_BUILD=1` uses the existing `.next`) |

- A test that uses `safeTestDatabaseUrl()` must be named
  `*.integration.test.ts`; in the `unit` lane that helper throws, so
  a test in the wrong place fails, it does not skip silently.
- The `integration` lane without `TEST_DATABASE_URL` fails in `scripts/test.ts`.
  `bun run check` needs no DB.
- The roster parser, ABK, matcher, buffer, and PAK contracts use committed synthetic
  workbooks in `tests/fixtures/`; they need no private files
  and do not skip the nine old cases through `skipIf`.

## The `bun test` runner (workspace ADR 0003)

Rules paid for with pain during the migration from Vitest:

- **Always go through `scripts/test.ts`** (or `bun run test*`). That wrapper
  sets `--isolate` (without it `mock.module` leaks between files), limits the
  run time from outside (`MENARA_TEST_TIMEOUT_MS`, default 10 minutes; the failure mode of
  `bun test` is a hang without an error), and creates/drops the integration lane's test DB.
  Do not use plain `bun test` in CI.
- **A `vi.mock` factory must not be async and call `await import(...)`**:
  the file hangs forever. Use a synchronous factory with a static `import` at the top.
- **Do not statically import a module that is also `vi.mock`ed**; use a dynamic import after
  the mock is installed (the pattern of `abk-name-mapping.integration.test.ts`). A static import
  makes a route loaded later use the real instance.
- **`vi.doMock` / `vi.resetModules` / `importOriginal` / `inject` do not exist.**
  Register a mock once per file; reload a module with a query
  (`import("../x.ts?run=2")`); capture the original version with `await import` before
  `vi.mock`; pass configuration through env (`MENARA_TEST_PROJECT`,
  `MENARA_TEST_DATABASE_URL`).
- The missing Vitest equivalents are in `tests/helpers/bun-compat.ts` (`hoisted`,
  `stubEnv`, `unstubAllEnvs`, `describeRunIf`, `itRunIf`, `poll`); fixed dates
  go through `setSystemTime` from `bun:test`.
- `expect(...).rejects` needs a real Promise: wrap Prisma results
  (`$executeRawUnsafe`, a lazy PrismaPromise) with `Promise.resolve(...)`.
- ESLint: `@vitest/eslint-plugin` is still used only as a linter and is given
  `settings.vitest.vitestImports: ["bun:test"]`; without that `it.only`, a test without
  an assertion, and duplicate titles pass silently.

## Coverage

The gate: **lines and functions only** (`scripts/coverage-gate.ts`). `bun test
--coverage` reports neither branches nor statements, and only gives the total
functions per file (FNF/FNH), not per function.

How it is computed: unit and integration run separately with lcov; lines
are summed across lanes, functions take the largest value per file (the actual
combined lower bound). Bun does not report files that are never imported,
so `scripts/coverage-impor-semua.test.ts` loads all files in scope
only to record the list of their lines; the hits from that run are not used. Files that
fail to load outside Next (`src/app/layout.tsx`, the `next/font` import) are not
counted and are printed by the gate.

Measurement 2026-11-11 (705 files in scope, `bun test`):

| Metric | Measured (covered/total) | Threshold (`scripts/coverage-thresholds.json`) |
|---|---|---|
| lines | 54.30% (24932/45915) | 53.5 |
| functions | 55.31% (1209/2186) | 54.5 |

The sync gate files (`pegawai-change-log.ts`, routes `changes`/`snapshot`): 97.22% /
84.48% / 90.91% lines, floor 80 lines and functions.

### Stage 4 (2026-11-12): integration tests for the rest of the Prisma repos

New tests: 24 more Prisma repos (19 files `tests/repo-*.integration.test.ts`,
including the three pilot repos) tested directly through `new PrismaX(prisma)`. Integration
358 tests (52 files), unit unchanged (2090 tests, 168 files).

| Metric | Measured (covered/total) | Global threshold |
|---|---|---|
| lines | 64.94% (29840/45950) | 64.5 |
| functions | 71.82% (1570/2186) | 71 |

Area `src/infrastructure/database/`: lines 70.97% -> 87.35% (5503/6300), floor
86.5; functions 100% (397/397), floor 99.5. Other areas unchanged. Repos that
still have a gap >= 15 lines (e.g. `PrismaUsulanKpStore`, `PrismaTiketStore`,
`PrismaPerencanaanPageQuery`) have not been worked on.

### Stage 3 (2026-11-12): integration tests for Prisma repos + routes/use cases

New tests: 22 repos in `src/infrastructure/database/repositories/` tested directly
(`new PrismaX(prisma)`, without a route or mock) in the integration lane through
`tests/repo-*.integration.test.ts` and `tests/helpers/repo-db.ts`; plus
`tests/crud-routes-2.test.ts` and five use case tests in the unit lane. Unit 2090 tests
(168 files), integration 271 tests (33 files).

| Metric | Measured (covered/total) | Global threshold |
|---|---|---|
| lines | 62.62% (28776/45950) | 62 |
| functions | 66.65% (1457/2186) | 66 |

The floor per area (`areas` in `scripts/coverage-thresholds.json`, a path prefix;
set about 0.5 points below measured). Stage 2 = the baseline before this stage:

| Area | lines measured (stage 2 -> 3) | floor lines | functions measured | floor functions |
|---|---|---|---|---|
| `src/infrastructure/database/` | 30.9% -> 70.97% (4471/6300) | 70 | 75.06% | 74.5 |
| `src/app/api/` | 58.9% -> 88.41% (2671/3021) | 87.5 | 97.99% | 97 |
| `src/core/use-cases/` | 79.1% -> 81.56% (7689/9427) | 81 | 74.37% | 73.5 |
| `src/core/services/` | 95.20% (377/396) | 94.5 | 100% | 99 |
| `src/core/entities/` | 53.35% (517/969) | 52.5 | 71.02% | 70.5 |
| `src/infrastructure/pak/` | 87.31% (764/875) | 86.5 | 100% | 99 |
| `src/infrastructure/abk/` | 93.44% (413/442) | 92.5 | 100% | 99 |
| `src/shared/` | 91.54% (1710/1868) | 91 | 95.12% | 94.5 |
| `src/application/composition/` | 50.56% (360/712) | 50 | 3.54% (7/198) | 3 |
| `src/app/(dashboard)/` | 45.35% (8238/18165) | 44.5 | 46.38% | 45.5 |

Ceiling: 92 files with `"use client"` (11,521 lines) only 1,398 lines are
covered. If all non-client code were 100% covered, the global would only be about 78%,
so 80% needs client component tests (a DOM harness) or a change to the
definition; that is a separate decision, not part of this stage. The biggest remaining non-client
gaps: Prisma repos outside the 22 repos of this stage (about 1,800 lines), entities
(`core/entities`), `application/composition` (functions 3.5%: the resolver thunks
are never called because route tests mock them), and `infrastructure/auth`.

Negative evidence for an area: the floor lines of `src/infrastructure/database/` was
raised temporarily to 80, `bun run test:coverage` exited 1 with
`src/infrastructure/database/ lines: 70.97% < 80%`; restored to 70.

The numbers above are **not comparable** with the Vitest/istanbul history below:
the "line" denominator differs (Bun counts physical lines with code, istanbul counts statement
lines). The measurements below are kept as history.

### History (Vitest/istanbul, before ADR 0003)

The istanbul provider (V8 needs `node:inspector`, which Bun lacks). The gated
metrics: lines, functions, branches, statements.

Scope of the 2026-11-09 measurement: `include` `src/**` and `proxy.ts`;
`exclude` `src/generated/**` (the Prisma client), `src/**/*.d.ts`, and the DS
registry copy that has been excluded since 2026-11-06:
`src/presentation/components/ui/**`, `src/presentation/components/patterns/**`,
`src/presentation/hooks/use-toast.ts`,
`src/presentation/hooks/use-persisted-collapsed.ts`, and
`src/presentation/lib/utils.ts`. There are 697 source files in scope:
638 files with Istanbul counters, including 398 files without lines
covered by tests; the other 59 files are only types or re-exports after
TypeScript transpilation. No executable code in scope is missing
from the report.

| Metric | Baseline (covered/total) | Threshold | Measured | Follow-up |
|---|---|---|---|---|
| lines | 41.65% (4261/10229) | 41 | 2026-11-09 | toward 80%, a follow-up issue |
| functions | 32.16% (1263/3927) | 32 | 2026-11-09 | toward 80%, a follow-up issue |
| branches | 37.64% (2841/7547) | 37 | 2026-11-09 | toward 80%, a follow-up issue |
| statements | 41.26% (4609/11170) | 41 | 2026-11-09 | toward 80%, a follow-up issue |

A gradual rise toward 80% (issue #36), measured 2026-11-11 with the same `include`
and `exclude` (the lines denominator 10,333 in stage 1, 10,337 in stage 2):

| Metric | Measured (covered/total) | Threshold | Stage |
|---|---|---|---|
| lines | 49.65% (5131/10333) | 49 | 1 |
| functions | 41.89% (1670/3986) | 41 | 1 |
| branches | 42.64% (3258/7640) | 42 | 1 |
| statements | 49.12% (5559/11316) | 48 | 1 |
| lines | 59.17% (6117/10337) | 58 | 2 |
| functions | 50.22% (2003/3988) | 49 | 2 |
| branches | 58.02% (4436/7645) | 57 | 2 |
| statements | 58.52% (6625/11320) | 58 | 2 |

Stage 1 added CRUD route tests, flat entity contracts, staff account use cases,
`RingkasanStatistikSDM`, and `proxy.ts`. Stage 2 rendered every `page.tsx`
Server Component in `src/app/(dashboard)/**` (46 pages) through
`renderToStaticMarkup` (the helper `tests/helpers/render-page.ts`, no new
dependency) with the composition resolver and guards mocked: the role guard, an empty
KEPALA scope, query parsing, 404, and display branches. Client components are mocked with stubs.

The remaining gap toward 80% (lines, 4,220 of 10,337): 1,488 lines in
`src/app/(dashboard)/**` that are almost all client components (forms, drawers,
action buttons; they need a DOM harness that has not been chosen) and about 2,730 lines
outside the dashboard. Pages alone are not enough: without a DOM harness, 80% requires
about 79% of the non-dashboard code that is not yet covered.

The historical baseline of 2026-11-03 used the same `include` but an `exclude`
of only the Prisma client and `*.d.ts`; its denominator differs from the current measurement,
so the percentage difference is not evidence of a rise in test coverage. The three
historical runs are identical; the numbers are kept as history:

| Metric | Baseline | Threshold | Measured | Follow-up |
|---|---|---|---|---|
| lines | 41.30% | 41 | 2026-11-03 | toward 80%, a follow-up issue |
| functions | 31.85% | 31 | 2026-11-03 | toward 80%, a follow-up issue |
| branches | 37.21% | 37 | 2026-11-03 | toward 80%, a follow-up issue |
| statements | 40.92% | 40 | 2026-11-03 | toward 80%, a follow-up issue |

- Two full runs of `bun run test:coverage` on 2026-11-09 produced identical
  covered/total and percentages for all four metrics. The whole suite
  was kept: 137 files passed, 1 skipped; 1320 tests passed, 9 skipped.
  To re-measure from your own clone, run that command; the default output
  is in `coverage/coverage-summary.json` (the summary) and
  `coverage/coverage-final.json` (the Istanbul counters). The report directory can
  be changed through `--coverage.reportsDirectory=<evidence-directory>`; both files
  are directly in the chosen directory. Logs and session artifacts are included
  in the work's handoff/review, and are not a dependency of the repo documentation.
- A measured rise promotes the threshold to a percentage floor, at most
  80, through a reviewed edit. The CI job `test:coverage` rejects a report
  below the committed threshold and does not change that number.
  The artifact `coverage-summary` stores `coverage/coverage-summary.json`
  (written by `scripts/coverage-gate.ts`, only lines/functions) from a passing run; a missing file makes
  the upload step fail (`if-no-files-found: error`). A threshold must not
  go down, including when the denominator or the provider changes (workspace `TESTING.md`
  §5a).
- Negative evidence (the Vitest era): the CLI override `--coverage.thresholds.lines=100`. Since
  ADR 0003 there is no CLI override; temporarily raise the floor in
  `scripts/coverage-thresholds.json` (e.g. lines 60) then restore it: the process
  exits 1 with `lines (global): … < 60%`.
  After a threshold promotion, `bun run check` and `bun run test:coverage`
  pass; the measured results stay the same. A passing CI run provides the summary
  through the artifact `coverage-summary`; the existence of the upload configuration is not
  evidence that the upload for a change that is not merged yet has run.
- The 80% sync gate (lines/functions/branches/statements) still applies specifically to
  `src/core/services/pegawai-change-log.ts` and
  `src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`, now computed
  from the whole suite, not only the sync tests.

## Test lint rules

`eslint.config.mjs` (the block `test/*`) enforces `TESTING.md` §5b as an
error: `@vitest/eslint-plugin` in `tests/` (linter only; `vitestImports: ["bun:test"]`), `eslint-plugin-playwright` in
`e2e/`, and `require-description` from
`@eslint-community/eslint-plugin-eslint-comments` in both. `node:assert`
and the helper `expectCode` count as assertions; `expect(value, message)`
is allowed.

The block `test/reference-import-fixture` rejects value imports/re-exports from
`@playwright/test` in `e2e/import-ui-cutover.spec.ts` and
`e2e/pemetaan-abk.spec.ts`, including aliases and namespaces. Use `test` and
`expect` from `./import-journey`; Playwright type imports are still allowed.
When adding a reference-only spec, also register it in this lint block and in the
spec selection in `playwright.config.ts`.

## Test database

- Fill in `TEST_DATABASE_URL` in `.env.test` (copy from `.env.test.example`):
  the URL of the local PostgreSQL 16 server with the user, without a DB name. A worktree without
  its own `.env.test` uses the main checkout's. CI fills in the same variable
  in the workflow.
- `scripts/test.ts` (the integration lane) uses `tests/helpers/database-uji.ts`
  and `menara-test-db.ts`:
  1. slug = `main` for the main checkout, the worktree folder name (snake_case)
     for other worktrees; `TEST_DB_SLUG` overrides it;
  2. a name outside `^[a-z0-9_]+_test$` is rejected before the first query;
  3. the template `menara_<slug>_tmpl_test` is migrated (`prisma migrate deploy`)
     only if the hash of `prisma/migrations` changed;
  4. the DB `menara_<slug>_<run-id>_test` is created from the template on every run;
     a random run-id tells apart concurrent runs on the same worktree;
  5. a PostgreSQL advisory lock protects the creation and cloning of the template;
     teardown drops only the DB that belongs to that run.
- A long slug is shortened with a hash so the name stays unique and fits within
  the PostgreSQL identifier limit. A run that is killed can leave a test DB
  behind for manual inspection. Without `TEST_DATABASE_URL`, integration fails.
- The application's `DATABASE_URL` is never used by tests. The workspace GC skips DBs
  with a run-id because it cannot tell whether the run is still active; do not
  assume such a DB is orphaned just from its name.

## Populated migrations

A `prisma migrate deploy` that only passes on an empty database does not prove a migration is safe. The test in `tests/migrasi-terisi.integration.test.ts` builds the previous release schema from `prisma/migrations` without the last migration, fills in synthetic tickets (two units, staff and entry relations, nulls, duplicate titles), then runs `prisma migrate deploy` on the real migration folder.

The test recovery is a disposable restore: `CREATE DATABASE ... TEMPLATE` from a snapshot before the upgrade, then the upgraded DB is dropped. Writes after the snapshot do not come back. Dropping a new column is not data recovery. Prisma has no automatic down migration; this test does not add one.

A changed SQL content changes `hashMigrasi`, so the template is rebuilt. The final schema identity alone is not enough. `PRISMA_MIGRATIONS_PATH` is only used by this test; production does not set it. Do not run production migrations from the suite.

## Staff journey

The chosen business outcome: a head recommends a staff member in their unit for transfer. `POST /api/v1/rekomendasi` stores a `rekomendasi_kepala` row. This endpoint already exists; the test adds no endpoint.

`tests/perjalanan-pegawai.integration.test.ts` calls that HTTP handler on the test DB. Only `auth()` is replaced so the session does not use a NextAuth cookie. The guard, use case, and Prisma run for real, and the role is re-read from the user row. Without a session the response is 401. The `PEGAWAI` role gets 403, with no new row. A `GET` with the staff id of another unit returns an empty list and does not include that unit's records. A `POST` with the `pegawaiId` of another unit and a `DELETE` with the recommendation id of another unit are rejected and do not change existing rows. A `POST` with a `pegawaiId` that is not a UUID responds 400.

The workspace minimum is still the role-matrix smoke plus axe (`TESTING.md` §5 and §7, `e2e/matriks-peran.spec.ts`, `e2e/aksesibilitas.ts`): login, the main page, and one other role page that is rejected. That smoke is not counted as this journey or as a rejection at the HTTP boundary.

An earlier note mentioned three mutation witnesses on `upsertDenganAudit` and the upsert/delete scope checks. The original red evidence was not found in this check, so the three witnesses are not confirmed. The journey test passing now does not prove those mutation witnesses.

## Test accounts

The single source: `prisma/akun-uji.ts`. The password of all accounts is `Test1234!`. The dev seed
(`bun run db:seed`, demo data active) plants them idempotently and refuses to
run if `NODE_ENV=production`, the DB host is not localhost, or the DB name
is not `menara`, `*_dev`, `*_test`. The production seed can still bootstrap an admin with `SEED_DEMO_DATA=false`.

| Email | Role | Staff/unit | For |
|---|---|---|---|
| `superadmin@test.local` | SUPER_ADMIN | — | superadmin-only actions |
| `admin@test.local` | ADMIN | — | HR read/write |
| `kepala@test.local` | KEPALA | demo province head | a non-empty KEPALA scope |
| `pegawai@test.local` | PEGAWAI | demo statistician, province | the `/saya` area |
| `pegawai2@test.local` | PEGAWAI | demo data processor, Malinau | data isolation between units |
| `nonaktif@test.local` | PEGAWAI, inactive | — | login must fail |
| `tanpaunit@test.local` | PEGAWAI | no staff member | rejection without a unit |

The bootstrap `admin@menara.dev` / `Admin123!` stays for compatibility with the
old setup; the account `pegawai@menara.dev` is no longer created and its staff
link was moved to `pegawai@test.local`.

The accounts in that table are shared only by tests that do not change state,
namely the role matrix. A test that changes state calls `akunWorker(akun, { runId, worker })`:
the email `lokal+<run-id>-<worker>@test.local`, a derived id, the same role, no
demo staff member, the same password. Two workers may mutate at the same time. Each test
restores the data it changed; the worker suffix alone does not replace a reset.
The same suffix is one identity, and the last move overwrites the
earlier one. The migration template stays a shared source locked by an advisory lock.
E2E plants workers `a` and `b` from the admin account for `e2e/isolasi-worker.spec.ts`.

## E2E

- Install the browser once: `bunx playwright install chromium`.
- `bun run test:e2e` runs through `scripts/browser-slot.sh`, which takes
  one browser slot of the machine (`TESTING.md` §5e) and runs the command directly
  if `CI` is set. A slot in use makes the command wait,
  then exit with code 75 without starting a browser. Locally,
  `with-browser-slot` must be on the `PATH` (`python3 ../../setup/machine-sync.py
  apply --only local-bin-links`). A sub-agent does not run this lane; the gate
  runs it once.
- Local workers are taken from `PW_WORKERS` (the machine budget, default 2) and the run
  is limited by a `globalTimeout` of 45 minutes. The reference lane (`E2E_REFERENCE_ONLY=1`)
  stays at 1 worker.
- `playwright.config.ts` picks a free port, then the webServer
  (`reuseExistingServer: false`) runs `e2e/siapkan-db.ts` (the DB
  `menara_<slug>_e2e_<run-id>_test` from the worktree template, then `db:seed` with demo
  data and test accounts), `bun run build`, and `next start`. The auth secret is made
  random per run.
- The `setup` project (`e2e/auth.setup.ts`) logs in through the UI once per active account and
  saves the `storageState` in `e2e/.auth/<run-id>/`. A worker email uses
  `+`, and its file name replaces `+` with `_` so it does not overwrite the shared
  account. Teardown
  cleans up the storage state and the DB that belong to this run, including if a test fails.
- `e2e/matriks-peran.spec.ts`: each account opens its main page then
  is redirected by `requirePageRole` when opening another role's page; the
  `nonaktif` account cannot log in.
- Headless Chromium; trace, screenshot, and video are only saved on failure
  in `test-results/<run-id>/`. The CI job `e2e` uploads them as the artifact
  `e2e-trace`. Two parallel runs need to use an already available `.next` build
  (`E2E_SKIP_BUILD=1`); parallel builds in the same directory are not yet
  isolated.
- The main page of each role is scanned by axe (`e2e/aksesibilitas.ts`, tags WCAG
  2.0/2.1/2.2 A and AA); serious/critical violations fail the test.
  The rules `color-contrast`, `aria-valid-attr-value`, and `aria-prohibited-attr`
  are temporarily disabled because their violations come from the design system
  (bpsprovkaltara/design-system#28, #29, #30). Remove them from `ATURAN_DIMATIKAN`
  when the issues are resolved.
- In CI (`CI` set) `forbidOnly` and `failOnFlakyTests` are active with retry 1
  only for the trace: a test that passes after a retry still fails. Locally retry is 0.
- `E2E_BASE_URL` replaces the local webServer with an external server (e.g. the
  production image in CI); without a webServer and without a local DB. The test accounts must already
  be seeded on that server.

## Lane profile

Menara is a full-stack Next.js app (`TESTING.md` §9). The main weight of testing is in
the unit and integration tiers, through route handlers and server actions against the
test Postgres. The browser lane is only for the role-matrix smoke with axe, the login
form, and a few UI journeys. A new test for logic, the sync contract,
or authorization goes into the integration tier, not E2E.

## CI

`.github/workflows/ci.yml` has three jobs (workspace `TESTING.md` §8):

| Job | Content |
|---|---|
| `quality` | lint without warnings (`--max-warnings 0`), typecheck, `test:coverage` against a Postgres service, build |
| `e2e` | build the production image from the `Dockerfile`, run the container (`--network host`, the entrypoint runs migrations), seed test accounts from the checkout, then Playwright with `E2E_BASE_URL` to the container |
| `security` | `bun audit --audit-level=high`, the gitleaks CLI (PR range; the whole history on a push to main), zizmor |

- The production env (`NODE_ENV=production`, a fictional secret per run) only exists in
  `docker run -e`. The seed runs on the host with `NODE_ENV=test`, because the seed
  refuses production.
- The image is built once. After Playwright passes, the workflow writes
  `bukti-e2e.json` (the revision `github.sha`, build digest, platform, run id, result
  `lulus` (passed)). `scripts/promosikan-image.sh` validates that evidence against the
  invocation identity — the revision, run id, and platform from the CI environment,
  not from the evidence content — and refuses before any Docker mutation if the evidence
  is missing, corrupt, not passed, or belongs to another revision/run/platform. The test
  registry is loopback HTTP only (`127.0.0.1:5000`), the container is uniquely named per
  invocation, without sudo and without writing Docker's global trust; cleanup only
  removes the container that this invocation actually created. Promotion copies the
  manifest on the registry side and reads the digest of both the candidate and the target tag
  directly from the registry; a tag is created only if the digest equals the evidence.
  The tag `menara:ci` is not an identity. The registry dies with the runner. This job
  uses no deploy secrets and does not deploy production. It is not evidence for the
  `quality` or `security` jobs (workspace ADR 0003).
- Container readiness is checked through `/api/health` (`status: ok`) then `/login`.
  On failure, the job prints `docker logs` and uploads `e2e-trace`.
- All `uses:` are SHA-pinned with a version comment; `concurrency` cancels superseded
  PR runs.
- The audit threshold is `high`. Root overrides in `package.json` are only used when
  a parent dependency still limits a vulnerable version; remove them when the parent supports
  the fix: `browserslist` 4.28.7 (Next/Babel), `fast-uri` 3.1.9
  (ESLint/Prisma), `minimatch@<4`→`brace-expansion` 1.1.21 and
  `minimatch@>=10`→`brace-expansion` 5.0.12 (the two minimatch majors are not
  compatible; ESLint 10 is held back by the `eslint-config-next` peer range),
  `js-yaml` 4.3.2 (ESLint), `sharp` 0.35.5 (Next), `source-map-js` 1.2.2
  (PostCSS/Prisma), and `zod` 4.6.7
  (eslint-plugin-react-hooks). Bun 1.4+ writes a `bun.lock` format
  (`lockfileVersion` 2/3) that the runtime pinned at 1.3.14 cannot read;
  always regenerate the lockfile with `bunx bun@1.3.14 install`.
- `.gitleaksignore` holds fingerprints of fictional values in test fixtures. Add
  an entry only for a value proven not to be a secret, with a comment giving the reason.

## Verification skill

[`verify-menara`](../.claude/skills/verify-menara/SKILL.md) drives the application
like a user (`TESTING.md` §5d): launch on a free port with the DB
`menara_<slug>_verify_<run-id>_test`, headless Playwright using the storage state
`e2e/.auth/`, evidence in `test-results/verify/<feature-id>/`. The feature map is in
[`features/`](../.claude/skills/verify-menara/features/README.md). The complex
and high-risk tiers still require verify according to the repo/workspace rules. The change
surface chooses scenarios inside that minimum, it does not remove it. Drive
evidence may only be reused if the source revision (including the local diff),
the feature/scenario scope, and the environment are the same, with the original artifacts still
inspectable. The same journey name or HEAD is not enough. Other automated evidence
does not replace a required drive. If a drive is blocked, report the gap;
the required CI jobs must still run. Session notes are kept in the local
handoff/evidence, not as a documentation dependency tracked by git.

- `bun run test:e2e` uses a subdirectory per run and does not empty
  `test-results/verify/`. Other Playwright commands with the default output in
  `test-results/` can still delete it.

## Import through the UI

`tests/pegawai-import.integration.test.ts` proves HTTP permissions, Safe merge,
Full snapshot confirmation, soft delete, account deactivation, audit rollback,
and tombstones consistent with the snapshot/changes endpoints. The ABK conflict
and name mapping suites prove observation/history, correction, idempotency, scope,
uniqueness, valid targets, atomic audit, and expired previews.

ABK apply locks the whole baseline table (including targets that do not exist yet)
before rebuilding the plan in a READ COMMITTED transaction. The digest binds the
file, the relevant mappings, the name candidates, and the baseline values of references,
staff, assignments, formations, needs, and details that the plan reads.
A concurrent change is rejected as 409 without retry; an import may wait for
a correction or hold mutations of those tables while the transaction runs.

`tests/abk-upload-freshness.integration.test.ts` proves a changed target
need, an exact-match staff member moving satker, a rebuild after waiting for
a correction, and rollback of the plan write. The conflict suite also proves
history when two valid placements at the same time change an active conflict.

The image/source journeys are separated so the demo dataset rejection guard stays intact:

```bash
bun run test:e2e
E2E_REFERENCE_ONLY=1 bun run test:e2e
```

The first run uses the demo for the role matrix/axe and PAK. The second run creates a new
disposable DB holding references + test accounts without demo staff, then
runs `import-ui-cutover.spec.ts` and `pemetaan-abk.spec.ts` serially:
an empty installation → the staff UI → the ABK UI → planning → a Sync API tombstone,
as well as mapping CRUD and rejection of a stale preview. CI runs both
against the same production image, with a separate database before promotion.
There is no seed/migration to a development or production database from the suite.

The fixture `e2e/import-journey.ts` stores the initial rows of the mutated tables
and restores them on teardown of every test, including when an assertion fails.
Both journeys stay serial on the disposable reference DB; they do not delete
other tests' fixture data, and a retry starts from the same initial state.

The `verify-menara` drives stay separate:

- `pegawai-import`: the default launch with demo, then the filter `-g pegawai-import`.
- `abk-konflik`: clean up the old instance, run
  `VERIFY_REFERENCE_ONLY=1 .claude/skills/verify-menara/scripts/verify.ts launch`,
  then the filter `-g abk-konflik`. This mode only plants references + test accounts.

Each drive uses headless Chromium, saves screenshots/ARIA and
read-only DB results in `test-results/verify/<feature-id>/`, then cleans up
its own instance. Old evidence does not replace a run on a different revision.

### Import and history review checklist

Use it when a change touches preview/apply or derived history:

1. Map the whole baseline the plan reads: references, staff candidates,
   mappings, placements, and target values, including targets that do not exist yet.
   Check that a baseline change is still detected even if the final plan result
   ends up the same; a digest of the write result alone is not enough.
2. Trace the start of the transaction, the lock order, the baseline reads, and the rebuild of
   the plan. A read that decides validation or a history transition must be
   protected; after waiting for a lock, use the latest committed state.
   Include writers outside the mapping flow and the possibility of inserting a new target.
3. Check the rejection of an expired preview (409) and the rollback of the related data, audit,
   and outbox. Validation outside the transaction is not evidence that
   apply used the same baseline.
4. For conflict history, trace two valid, simultaneous placement changes:
   the initial state is read after the lock, then the observation and transition
   reflect the commit order without losing a change.

Use the real DB regressions in
`tests/abk-upload-freshness.integration.test.ts` and
`tests/abk-conflicts.integration.test.ts` as evidence and the test pattern.
A mocked lock or a digest assertion alone does not prove the behavior while waiting for
another transaction.
