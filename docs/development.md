# Developing Menara

## Prerequisites

Use Bun 1.4.5 (`packageManager`, Docker and CI) and host-local PostgreSQL 16 for the `menara` development database and isolated per-worktree test databases. Docker is used for deployment. Check `bun --version` and `psql --version`. No GitHub token is needed for installation; design-system components are checked-in registry copies. External workspace files are not needed to run this clone. All commands below run from the repository root.

## Local setup

```bash
git clone https://github.com/bpsprovkaltara/menara.git
cd menara
cp .env.example .env
# Set local DATABASE_URL, secret, NEXTAUTH_URL=http://localhost:3002
bun install --frozen-lockfile
createdb menara
bun run db:generate
bunx prisma migrate deploy
bun run db:seed
bun run dev
```

Development runs at http://localhost:3002; production `bun run start` uses http://localhost:3001. Setup creates and seeds a database: use only your own local database. The default dev admin is `admin@menara.dev` / `Admin123!`, overridable by seed environment. Development seed also creates shared test accounts `<role>@test.local` / `Test1234!`; see [testing](testing.md). It rejects non-local hosts or names other than `menara`, `*_dev`, and `*_test`. Production seed requires `SEED_ADMIN_PASSWORD` and never uses dev credentials.

### Employee data

Production starts with references and a bootstrap account, without sample employees or ABK. Import employees through **Pegawai → Import Excel**, then ABK through **Perencanaan → Import ABK**. Both require preview before apply; the employee dialog provides a template. Safe merge retains employees absent from the workbook. Full snapshot is SUPER_ADMIN-only, requires deactivation confirmation, and produces soft deletes and sync tombstones.

Deterministic synthetic employee, ABK conflict/mapping and PAK workbooks live in `tests/fixtures/`; parser, matcher and buffer tests require no private files. Development/test seed has small synthetic demo data; reference-only seed (`SEED_DEMO_DATA=false`) creates no employee, formation or ABK needs. Planning displays **ABK belum diimpor** until needs exist, which differs from an imported zero need.

Authorized operators upload real data through the UI; do not copy it into containers or commit it. Old ABK sources and static mappings were removed from HEAD without rewriting Git history. Existing installations follow the [private transition](operations.md#private-transition-for-abk-sources) before deleting the last source archive. Reseeding is not a production update procedure.

## Environment

Use `.env.example`; never copy secrets from another environment. Development `DATABASE_URL` must point to your own local database. Generate auth/key secrets with `openssl rand -base64 32` and `openssl rand -hex 32`; dev `NEXTAUTH_URL` uses port 3002. Integration tests use `TEST_DATABASE_URL` in `.env.test` pointing to local PostgreSQL; the helper creates per-worktree/run test databases. See [testing](testing.md) and [operations](operations.md).

## Scripts

| Script | Command verbatim |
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
| `bun run db:backfill-akun-pegawai` | `bun scripts/backfill-akun-pegawai.ts` |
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

`dev/build/start` run Next. `check` runs lint, typecheck and service-free unit tests. Integration uses a real isolated test database; coverage enforces the measured global/area and 80% sync gates; E2E uses headless Playwright. Generate builds the client. Migrate/push, seed, backfills, PAK CLI import, SKP migration and API-client issuance require the correct target DB and appropriate operator authorization. `db:bundle-scripts` only builds the deployment reference-seed bundle. Operational employee and ABK imports use the UI.

## Branching and commits

Use Conventional Commits `type(scope): subject`, with types feat/fix/refactor/chore/docs/test/perf/ci and domain scopes such as pegawai, unit-kerja, riwayat, dokumen, auth, db and infra. The operator has not maintained current branch protection or PR targets; an old contribution document's `develop` suggestion is not evidence of active settings. Agents do not commit, push or merge without an explicit request.

## Adding a feature

1. Inspect working tree, schema, routes, tests and invariants; classify risk.
2. For a new domain, add an immutable entity and port, then a failing use-case/helper test.
3. Add Prisma adapter and mapper; schema changes require reviewed SQL migration and integrity checks.
4. Validate external inputs with shared Zod schemas.
5. Wire use case and adapter through a composition resolver.
6. Implement API route: guard → parse/validate → execute → unwrap → response helper.
7. Build UI from the design system and presentation layer; select fields and scope on the server before Client Components.
8. Update reference seed, API/database docs, or a new ADR when applicable.

### TDD and delegation

Delegation specifies behavioral seam, focused test command, isolated checkout/test DB, and who runs tests. If workers cannot execute tests, the coordinator runs the test to establish failure before delegating the minimal implementation, then reruns it after integration. Repeat per behavior slice and run the full suite after integration.

Distinguish tests merely written from commands actually executed with their results. A red-green claim requires evidence of both runs; a worker execution restriction does not make test writing equivalent to executed TDD.

## Code conventions

Domain terms are Indonesian; technical identifiers may be English. `@/*` aliases `src/*`. Keep entities framework-free, repository ports in core and implementations in infrastructure. Use Result/DomainError and Zod boundaries; do not swallow errors. Models with `deletedAt` use soft delete. Share schemas between forms and routes when their contracts match. Follow [DESIGN](../DESIGN.md) for composites/navigation and use `presentation/components/charts/echart.tsx` for charts.

## Testing

```bash
bun run check
bun run test:coverage
cp .env.test.example .env.test   # replace <user>
bun run test:integration
```

For database tests, set `TEST_DATABASE_URL` in `.env.test`; `scripts/test.ts` reads it and prepares the worktree test DB. Tests must fail closed unless the host is localhost/127.0.0.1 and DB name matches `^[a-z0-9_]+_test$`. Never truncate or migrate shared development, staging or production DBs. See [testing](testing.md) for isolation and measured global baseline, and [AGENTS](../AGENTS.md) for the risk matrix. CI uses PostgreSQL 16 and runs generate, lint, typecheck, coverage and build; integration setup migrates template `menara_main_tmpl_test`.

## Debugging

- Database connection: use `pg_isready`, privately check `DATABASE_URL` host/name and confirm local `menara` exists.
- Missing/drifted generated client: run `bun run db:generate` and restart dev after generated changes.
- Busy dev port 3002: identify the process with `lsof -i :3002` and stop only your own process safely.
- Login/session: check consistent secrets and URL/port/domain; production reverse proxies need `AUTH_TRUST_HOST=true`. Inactive/deleted accounts and forbidden roles remain denied.
- API validation: inspect error/code/details with synthetic data. SQL/auth logging may contain PII; do not dump payloads or secrets in real-data environments.

## Contributing

Describe problem, behavior, scope, data risk and actual command results in the PR. Review typecheck/lint and proportional tests; schema create/update/list; actor/object scope; domain/port purity; migrations/seeds; environment/docs; and import/sync preview/apply, atomicity and masking when relevant. Obtain team review, resolve requested changes, reverify, and let the maintainer integrate according to branch rules. UI screenshots use synthetic data. Keep the change minimal.

For preview/apply or derived-history changes, review the [import concurrency checklist](testing.md#import-and-history-review-checklist) and real database evidence, not unit results alone.
