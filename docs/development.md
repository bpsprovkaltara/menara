# Menara Development

## Prerequisites

Bun 1.3.14 follows packageManager (Docker and CI use the same version), a host-local PostgreSQL 16 for the dev DB `menara` and the test DB per worktree. Docker is used for deployment. PostgreSQL 16 is used natively, in Compose, and in CI. Verify with `bun --version`, `psql --version`. Install needs no GitHub token; the DS components are already in the repo as a registry copy. These prerequisites are enough: a folder layout or workflow documents outside the clone are not needed. All commands below are run from the repository root.

## Local setup

```bash
git clone https://github.com/bpsprovkaltara/menara.git
cd menara
cp .env.example .env
# Fill in the local DATABASE_URL, secrets, NEXTAUTH_URL=http://localhost:3002
bun install --frozen-lockfile
createdb menara
bun run db:generate
bunx prisma migrate deploy
bun run db:seed
bun run dev
```

Development runs at http://localhost:3002; the production `bun run start` at http://localhost:3001. This setup creates the database and seed; use it only on a local database that you own. The default dev seed credentials are `admin@menara.dev` / `Admin123!`; the seed environment can change them. The dev seed also plants uniform test accounts `<role>@test.local` / `Test1234!` ([testing](testing.md)) and refuses to run if the DB host is not localhost or the DB name is not `menara`, `*_dev`, or `*_test`. The production seed requires SEED_ADMIN_PASSWORD and does not use dev credentials.

## Staff data

Production starts from references and the bootstrap account, without sample staff or ABK. Fill in the staff list through **Pegawai → Import Excel**, then ABK through **Perencanaan → Import ABK** (UI labels stay Indonesian). Both flows need a preview before apply; the staff template is available in the dialog. Safe merge keeps staff who are outside the file. The full snapshot is only for SUPER_ADMIN, needs a deactivation confirmation, and produces soft deletes and Sync API tombstones.

Deterministic synthetic workbook fixtures are in `tests/fixtures/`: staff, ABK conflict/mapping, and PAK. The parser, matcher, and buffer tests do not need private files. The development/test seed has a small synthetic demo data set; the reference seed (`SEED_DEMO_DATA=false`) does not create staff, formation, or ABK needs. Planning shows **ABK not imported yet** until there is needs data; that is different from an imported need of zero.

Real data is uploaded through the UI by an authorized manager, not copied into a container or committed. The ABK sources and the old static mapping have been removed from HEAD; the Git history is not rewritten. An old installation follows the [private transition procedure](operations.md#private-abk-source-transition) before discarding the last source archive. Reseeding is not a production update procedure.

## Environment

Use .env.example, do not read/copy the secrets of another environment. The dev DATABASE_URL points at a local database that you own. Create auth secrets/keys with `openssl rand -base64 32` and `openssl rand -hex 32`; NEXTAUTH_URL for dev uses port 3002. Integration uses `TEST_DATABASE_URL` in `.env.test`, pointing at a local PostgreSQL server; the helper makes the test DB name per worktree/run ([testing](testing.md)). See [operations](operations.md) for the deployment environment.

## Scripts

| Script | Verbatim command |
|---|---|
| `bun run dev` | `bun --bun next dev -p 3002` |
| `bun run build` | `NODE_ENV=production bun --bun next build --webpack` |
| `bun run start` | `bun --bun next start -p 3001` |
| `bun run lint` | `eslint` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run db:generate` | `prisma generate` |
| `bun run db:push` | `prisma db push` |
| `bun run db:migrate` | `prisma migrate dev` |
| `bun run db:seed` | `bun prisma/seed.ts` |
| `bun run db:bundle-scripts` | `bun scripts/bundle-db-scripts.mjs` |
| `bun run db:backfill-katalog-jabatan` | `bun scripts/backfill-katalog-jabatan.ts` |
| `bun run db:import-pak` | `bun scripts/import-pak.ts` |
| `bun run db:backfill-changelog` | `bun prisma/backfill-pegawai-changelog.ts` |
| `bun run db:migrate-skp` | `bun scripts/migrate-skp-to-ak-bulanan.ts` |
| `bun run api-client:create` | `bun prisma/create-api-client.ts` |
| `bun run db:studio` | `prisma studio` |
| `bun run test` | `bun scripts/test.ts all` |
| `bun run test:unit` | `bun scripts/test.ts unit` |
| `bun run test:integration` | `bun scripts/test.ts integration` |
| `bun run test:coverage` | `bun scripts/coverage-gate.ts` |
| `bun run test:watch` | `bun test --watch --isolate` (unit) |
| `bun run test:e2e` | `playwright test` |
| `bun run check` | `bun run lint && bun run typecheck && bun run test:unit` |

dev/build/start run Next; check = lint + typecheck + unit without services; test:integration uses a real test database; test:coverage enforces the global, per-area, and 80% sync gate thresholds; test:e2e uses headless Playwright ([testing](testing.md)). generate builds the client; migrate/push, seed, backfills, the PAK CLI import, the SKP migration, and API client issuance need the right DB target and operator permission. db:bundle-scripts only builds the reference seed bundle for deployment. Operational staff and ABK import is only through the UI.

## Branching and commits

Use Conventional Commits: `type(scope): subject`, type feat/fix/refactor/chore/docs/test/perf/ci. Scope domain pegawai, unit-kerja, riwayat, dokumen, auth, db, infra. The develop/main strategy/protection and the PR target are not maintained — to be filled in by the operator; the old contribution document proposed develop, which is not proof of the active branch setup. Agents do not commit/push/merge without an explicit command.

## Flow for adding a feature

1. Read the working tree, schema/routes/tests and invariants; classify the risk.
2. If a new domain is needed: an immutable entity and port, then a failing use case/helper test.
3. A Prisma adapter + mapper; a schema change has a SQL migration and an integrity review.
4. A Zod schema in shared/validations for external input.
5. A composition resolver pairs the use case and adapter.
6. API route: guard → parse/validate → execute → unwrap → response helper.
7. UI from the DS/presentation; choose columns and scope on the server before the Client Component.
8. Update the seed if there is a new reference, API/database docs if the contract changes, and a new ADR if a decision changes.

### TDD and delegation

A delegation contract names the behavior seam, the targeted test command, the isolated
checkout/test DB, and who runs the tests. If the tool forbids a subagent
from running tests, the coordinator runs that case until it fails because of
the behavior that does not exist yet before delegating the minimum implementation, then
runs the same case after integration. Repeat per behavior slice;
the full suite is run after all slices are integrated.

A report distinguishes tests that were only written from commands that were actually
run together with their results. A red-green claim needs evidence of both runs;
a ban on execution for a subagent is not a reason to call writing a test
a TDD that has been run.

## Code conventions

The domain uses Indonesian terms; technical ones may be English. The alias @/* to src/*. Entities are framework-free; repository ports in core/repositories, implementations in infrastructure/database/repositories. Business errors use Result/DomainError, the boundary is Zod; do not swallow errors. A model with deletedAt must use soft delete. Forms and routes use a shared schema if the contract is the same. UI/nav composites follow [DESIGN](../DESIGN.md), charts always use the wrapper presentation/components/charts/echart.tsx.

## Testing

```bash
bun run check
bun run test:coverage
```

For the test DB, fill in `TEST_DATABASE_URL` in `.env.test` once; `scripts/test.ts`
reads it itself and prepares the worktree test DB ([testing](testing.md)):

```bash
cp .env.test.example .env.test   # replace <user>
bun run test:integration
```

Tests must also fail closed if the host is not localhost/127.0.0.1 or the DB name does not match `^[a-z0-9_]+_test$` ([testing](testing.md)). No truncation/migration to menara_dev/shared/staging/production. The [AGENTS](../AGENTS.md) matrix decides the minimum per risk; the global threshold = the measured baseline ([testing](testing.md)). CI uses Postgres 16 and runs generate, lint, typecheck, test:coverage (the scripts/test.ts integration project migrates the template menara_main_tmpl_test), build.

## Debugging

- The DB does not connect: pg_isready, check the host/name of DATABASE_URL privately, make sure the dev DB `menara` exists.
- The generated client is missing/drifted: bun run db:generate; restart dev after a generated change.
- Dev port 3002 is busy: identify the process with lsof -i :3002; stop your own process in an orderly way.
- Login/session: consistent secrets, URL matching the port/domain; the production reverse proxy needs AUTH_TRUST_HOST=true. An inactive/soft-deleted account and a disallowed role are still rejected.
- API validation: check error/code/details; use synthetic data. SQL/auth logging can hold PII; do not enable payload or secret dumps in an environment with real data.

## Contributing

A PR explains the problem/behavior, the scope, the data risk, and the results of commands that were actually run. Checklist: typecheck/lint and proportional tests; create/update/list schemas; actor/object scope; domain/port stay pure; migration/seed if relevant; the env example/docs; preview/apply, atomicity, masking if import/sync. Ask a team member to review, handle request_changes, verify again, then the manager integrates according to the established branch rules. UI screenshots only use synthetic data. A minimal change.

For a change to preview/apply or derived history, the reviewer follows the
[import concurrency checklist](testing.md#import-and-history-review-checklist)
and checks real DB evidence, not just unit test results.
