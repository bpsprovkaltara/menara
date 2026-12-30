# Menara — Human Resources Information System

Menara is the human resources information system for BPS Provinsi Kalimantan Utara.
It manages employee data, ABK and job formation, rank promotion including PAK,
mutation, study leave, HR documents, and leadership dashboards.

Menara is the **source of truth for employee data**. Other applications — chiefly
[Kinara](https://github.com/bpsprovkaltara/kinara-app) — consume its data through
the Sync API, not by copying the database. Kinara is a separate repository and is
not a build dependency.

## Features

- **Employee data** with job history, hierarchical work units, and HR documents.
- **ABK and formation**: staffing needs per echelon, job assignment, and ABK summaries.
- **Rank promotion and PAK**: PAK determination, monthly AK, promotion periods,
  proposals, recommendations, and PAK projection.
- **Mutation and study-leave assessment** with computed scores and batch rescore.
- **Two-stage Excel import for ABK and PAK** — `preview` then `apply` — with conflict
  detection, blockers, and file SHA-256 idempotency.
- **Leadership dashboard**: HR statistics, ABK recap, and rank-promotion projection.
- **Sync API** for external consumers: keyset-paginated snapshot plus cursor-based
  change stream, with transactional outbox and tombstones.
- **Four-role RBAC** with work-unit subtree restrictions for the KEPALA role.

### Roles and access

| Role | Access |
|---|---|
| `SUPER_ADMIN` | Full administration and write access, including superadmin-only actions |
| `ADMIN` | HR read/write; can manage KEPALA and PEGAWAI roles |
| `KEPALA` | Explicit leadership dashboard and workflows. **Not** a general write role |
| `PEGAWAI` | Employee-facing areas, mainly `/saya` |

For KEPALA, unit scope is resolved via `requireScoped()` / `requireScopedPage()`
(`{ session, scope }`). A value of `[]` means empty scope and must produce an
explicit empty state — never widen into an unbounded query. Guards re-read `activeRole`
from the database and reject inactive or soft-deleted users.

## Technology

| Technology | Pinned version / source |
|---|---|
| Next.js / React | 16.5.0 / 19.3.1 |
| Prisma / adapter-pg | 7.10.1 / 7.10.1 |
| Design System | BPS shadcn registry mirror (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.5 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.4.5) |
| ECharts / Zod | 6.1.0 / 4.6.7 |
| Bun | 1.4.5 (packageManager; pnpm/npm rejected by `preinstall`) |
| Runtime / PostgreSQL | Docker `oven/bun:1.4.5-slim` / Postgres 16; CI Bun 1.4.5 / Postgres 16 |

Versions above come from `bun.lock`; manifest ranges are not resolved versions. The
`@/*` alias maps to `src/*`.

### Architecture

Clean Architecture. Domain is the innermost layer and knows nothing of Next.js, UI,
HTTP, or concrete Prisma repositories.

| Layer | Location |
|---|---|
| Domain | `src/core/` — entities, repositories (ports), use-cases, errors, services |
| Result | `src/shared-kernel/result.ts` — use cases return `Promise<Result<T, DomainError>>` |
| Application | `src/application/composition/<domain>.ts` — composition root |
| HTTP adapter | `src/interface-adapters/http/` — error mapping, `unwrap`, response helpers |
| Infrastructure | `src/infrastructure/` — Prisma implementations, auth, import pipeline |
| Delivery/UI | `src/app/`, `src/presentation/components/`, `src/shared/` |

Request flow:

```text
proxy.ts → route → guard → Zod → composition resolver → use case
        → repository port → Prisma adapter → unwrap → response helper
```

> The `middleware.ts` convention is **no longer used**; coarse gating lives in root
> `proxy.ts`. Proxy is coarse gating only — object-level authorization remains
> mandatory on every route and Server Function.

Expected business failures return `Result`, not exceptions. Route handlers do not
import `NextResponse`; they use `ok()`, `created()`, or `noContent()` inside
`withErrorMapping()`.

## Quick start

### Prerequisites

- Bun 1.4.5 (exact version in `packageManager`, `package.json`).
- PostgreSQL on the host, with separate development and test databases.

That is enough to develop this repo from a clone in any directory. No workflow or
folder layout outside this repo is required.

`docker-compose.yml` is for staging and production only.

```bash
cp .env.example .env
# Set DATABASE_URL=postgresql://localhost:5432/menara?schema=public
# Set NEXTAUTH_SECRET, INTERNAL_API_KEY, NEXTAUTH_URL=http://localhost:3002
bun install --frozen-lockfile
createdb menara
bun run db:generate
bunx prisma migrate deploy
bun run db:seed
bun run dev
```

The dev server runs at **http://localhost:3002**; `bun run start` production uses port
**3001**. Generate secrets with `openssl rand -base64 32` / `openssl rand -hex 32`.
This setup/seed targets only your local database. Initial dev seed login
`admin@menara.dev` / `Admin123!` (override via SEED_ADMIN_EMAIL/PASSWORD, required in
production), plus uniform test accounts `<role>@test.local` / `Test1234!` — see
[testing](docs/testing.md). Full setup and scripts: [development](docs/development.md).

### Environment variables

| Variable | Required | Default | Notes |
|---|---|---|---|
| `DATABASE_URL` | yes | — | PostgreSQL connection |
| `NEXTAUTH_SECRET` | yes | — | JWT signing key (`openssl rand -base64 32`) |
| `NEXTAUTH_URL` | yes | — | Canonical URL. For `bun run dev` use `http://localhost:3002`. `.env.example` uses `http://localhost:3001` because that is the `bun run start` and image port |
| `INTERNAL_API_KEY` | yes | — | Shared secret for service-to-service calls |
| `NODE_ENV` | no | `development` | `development` / `production` |
| `PORT` | no | `3001` | Production server port |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | no | — | Used by container deployment |

Development and test databases must be host-local and separate. For testing, copy
`.env.test.example` to ignored `.env.test` and set `TEST_DATABASE_URL` (server only);
the test DB name is derived from the worktree.

Secrets must come only from the environment — do not hardcode, display, log, or commit
them.

### Commands

| Command | Purpose |
|---|---|
| `bun run dev` | Dev server on port 3002 |
| `bun run build` / `bun run start` | Build and run production (port 3001) |
| `bun run lint` | ESLint |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run check` | Lint + typecheck + unit tests, no services |
| `bun run test:unit` / `bun run test:integration` | `unit` / `integration` lanes (`bun test --isolate`, test DB) |
| `bun run test` / `bun run test:watch` | `bun test`, both lanes |
| `bun run test:coverage` | Both lanes with coverage gate (CI) |
| `bun run test:e2e` | Playwright E2E headless (role matrix smoke + axe) |
| `bun run db:generate` | Generate Prisma client |
| `bun run db:push` / `bun run db:migrate` | Apply schema |
| `bun run db:seed` | Reference/bootstrap; demo data dev/test only |
| `bun run db:studio` | Prisma Studio |
| UI Pegawai / Perencanaan | Preview/apply employee list and ABK |
| `bun run db:import-pak` | PAK script; PAK import also in UI |
| `bun run db:backfill-changelog` | Backfill `PegawaiChangeLog` |
| `bun run db:backfill-akun-pegawai` | Create missing `PEGAWAI` accounts for active/on-leave employees |
| `bun run db:migrate-skp` | Migrate SKP to monthly AK |
| `bun run api-client:create` | Create API client and key |

> Database commands and `api-client:create` **change state**. Verify the target
> database before running them.

### Directory structure

```text
menara/
├── proxy.ts                   # Coarse gate /dashboard, /api/v1, /api/internal
├── prisma/                    # schema.prisma, migrations, seed, import scripts
├── src/
│   ├── app/
│   │   ├── (dashboard)/       # Authenticated pages
│   │   ├── login/
│   │   └── api/
│   │       ├── auth/          # NextAuth handlers
│   │       ├── health/
│   │       ├── v1/            # Admin REST API (session-protected)
│   │       ├── internal/      # Service-to-service (API key)
│   │       └── sync/v1/       # Employee Sync API (Bearer key + scope)
│   ├── core/                  # entities/, repositories/, use-cases/, errors/, services/
│   ├── application/           # composition/ — wire use cases to adapters
│   ├── interface-adapters/    # http/ — error mapping, unwrap, response helpers
│   ├── infrastructure/        # database/ (Prisma), auth/, import pipeline
│   ├── presentation/          # components/{ui,layout,charts,forms,import}, hooks/, lib/, providers/
│   ├── shared/                # constants/, lib/, utils/, validations/ (Zod)
│   ├── shared-kernel/         # result.ts
│   ├── types/                 # NextAuth type augmentation
│   └── generated/prisma/      # Prisma client (gitignored)
├── tests/                     # bun test
├── docs/                      # Documentation + decisions/ (ADR) + modules/
├── scripts/                   # import-pak, backfill, migrate-skp
└── bunfig.toml                # bun test: isolate; coverage gate in scripts/
```

### API

Three surfaces with different trust boundaries:

| Surface | Base path | Authentication |
|---|---|---|
| Admin | `/api/v1/` | NextAuth session + per-route policy |
| Internal | `/api/internal/` | `INTERNAL_API_KEY` |
| Sync | `/api/sync/v1/` | Per-client Bearer key, hash stored in DB, requires `pegawai:read` scope |

`/api/v1/` domains: `pegawai`, `unit-kerja`, `riwayat-jabatan`,
`dokumen-kepegawaian`, `formasi-jabatan`, `kebutuhan-pegawai`,
`penugasan-jabatan`, `penetapan-pak`, `ak-bulanan`, `periode-kenaikan-pangkat`,
`usulan-kenaikan-pangkat`, `rekomendasi`, `penilaian-mutasi`,
`penilaian-tugas-belajar`, `profil-pengembangan`, `skenario-proyeksi`,
`ranking`, `notifikasi`, `audit`, `import/{abk,pak}`, and
`dashboard/{statistik-sdm,rekap-abk,kenaikan-pangkat}`.

Full contract: [docs/api.md](docs/api.md); Sync API consumer contract:
[docs/sync-api.md](docs/sync-api.md).

#### Sync API

- Initial snapshot via `/api/sync/v1/pegawai/snapshot` with keyset pagination. The
  first page `snapshotCursor` must be retained until completion.
- Changes via `/api/sync/v1/pegawai/changes?since=<cursor>`. Cursors are monotonic;
  a cursor past the high-water mark is rejected as a validation error.
- Payload is full state snapshot. Consumers must idempotently upsert, commit the local
  transaction, **then** persist `nextCursor`.
- Every employee mutation writes `PegawaiChangeLog` in the same transaction — this is
  transactional outbox; do not split it.
- Soft delete appears as tombstone `DELETE` / `deleted: true`. Replicas must not hard
  delete because historical relations exist.
- Required data minimization: address, date of birth, religion, internal roles, and
  unneeded internal identifiers are not sent. `nomorHp` is restricted data.

### ABK and PAK import

Uploads use multipart field `file`, `.xls`/`.xlsx` extension, 20 MB limit, Node runtime,
and only `SUPER_ADMIN`/`ADMIN`. Flow is always `preview` then `apply`; apply rebuilds
the plan and rejects when blockers exist.

- **ABK** — match employees exactly or via override, report satker conflicts and
  unmapped rows, then apply formation, per-echelon needs, and assignments in one
  transaction.
- **PAK** — validate anchors, job/rank/AK references, rejected rows, conflicts, and
  canonical drift. File SHA-256 identifies a batch; re-uploading an `APPLIED` batch
  returns `alreadyApplied`.

NIP and PII are masked in preview and stored reports.

### Testing

```bash
bun run check
bun run test:coverage
```

| Change type | Verification |
|---|---|
| Entity / helper / use case | Focused unit tests including invalid input and boundaries; `bun run check` |
| Route / validation / auth | Route and guard tests: status, envelope, typed errors; `bun run check` |
| Prisma / schema / migration | Mapper and integrity tests; generate when schema changes; integration on worktree test DB only; review SQL |
| Sync / outbox | Contract and route tests; `bun run test:coverage` (80% sync gate); `bun run test:integration` when locks or transactions change |
| ABK / PAK | Parser, plan, boundary, DB import; preview/apply, blockers, idempotency, atomicity, PII masking |
| KEPALA | Authz, roles, actor transitions, subtree scope, explicit empty-scope tests |
| UI / chart / form | Presenter and helper tests; `bun run check`; manual check responsive, keyboard, loading, empty, error |
| Cross-feature | Focused tests first, then `bun run check` and `bun run test:coverage` |

`scripts/coverage-gate.ts` enforces global and per-area thresholds at measured baselines
(`scripts/coverage-thresholds.json`, `docs/testing.md`; promotion toward 80% via reviewed
edits, CI does not rewrite numbers) and 80% (lines/functions) for `pegawai-change-log.ts`
and sync snapshot/changes routes; branches and statements are not reported by `bun test`
(ADR 0003). Global 80% is not yet met.

Integration tests may only target databases on `localhost`/`127.0.0.1` named
`menara_<slug>_test` (see [testing](docs/testing.md)).

## Deployment

Standalone Dockerfile runs Bun (`oven/bun:1.4.5-slim`) on port 3001; Compose provides
PostgreSQL 16. Documented production uses Coolify and `https://menara.kaltarastats.id`.
Startup migrations, health, backup, and rollback: [operations](docs/operations.md).

## Contributing

See [docs/development.md](docs/development.md). In short:

- Apply minimal changes; do not refactor, rename, or reformat unrelated areas.
- For bugs and new logic, start from a failing test that proves the need.
- Build UI from the design system; all charts via
  `src/presentation/components/charts/echart.tsx`, do not import `echarts` directly.
- Update documentation or ADRs when contracts and decisions change.

## Security

- Secrets only from the environment. Do not hardcode, display, log, or commit `.env`.
- Use Prisma or parameterized queries; raw SQL must be parameterized.
- Validate authentication, active role, object-level scope, and soft-delete status on
  every route.
- Do not weaken proxy, guards, API client scope, upload validation, or masking to pass
  tests.
- PAK/ABK-related mutations, audit, outbox, and status changes must be atomic.
- Public errors must not leak stack traces, SQL, credentials, or PII. Do not log API
  keys, PII payloads, or full NIP.

Report vulnerabilities through the maintainer private channel; official contact not
maintained yet — operator fills this in. Include reproduction with synthetic data,
impact, and environment without secrets. Do not open public issues for vulnerabilities.

## Documentation

| Document | Contents |
|---|---|
| [AGENTS](AGENTS.md), [CLAUDE](CLAUDE.md) | Agent invariants and workflow; CLAUDE is a symlink |
| [PRODUCT](PRODUCT.md), [DESIGN](DESIGN.md) | Product facts and visual/token language |
| [Architecture](docs/architecture.md) | Layers, request flow, integrations, lint contract |
| [API](docs/api.md), [Sync API](docs/sync-api.md) | Endpoints and consumer protocol |
| [Database](docs/database.md) | Models, relations, indexes, migrations, data access |
| [Development](docs/development.md), [Testing](docs/testing.md), [Operations](docs/operations.md) | Setup/contribution, test DB/accounts, deploy/incidents |
| [CI runners](docs/ci-runners.md) | Runner capacity, queue diagnostics and hosted fallback |
| [Glossary](docs/glossary.md) | Domain terms |
| [Profil SDM](docs/modules/profil-sdm.md) | Profile/statistics model and flows |
| [Perencanaan ABK](docs/modules/perencanaan-abk.md) | Formation, needs, filling, periods |
| [Proyeksi PAK](docs/modules/proyeksi-pak.md) | Anchors, credit figures, eligibility |
| [Mutasi/tugas belajar](docs/modules/mutasi-tugas-belajar.md) | Inputs and analysis scores |
| [Fondasi kepegawaian](docs/fondasi-kepegawaian.md) | Fact ownership and product decisions; implementation status separated |
| [Layanan kepegawaian](docs/layanan-kepegawaian.md) | Queue/consultation/request/library product contracts |
| [Architecture decisions](docs/adr/) | Decisions and superseded guidance |

Session artifacts are not committed. There is no separate roadmap; durable product
decisions live in the two fondasi/layanan documents above.

### Related projects

Separate repositories. Cloning Menara does not require a checkout in a sibling folder.

- [Kinara](https://github.com/bpsprovkaltara/kinara-app) — employee performance app
  that consumes Menara Sync API.
- [BPS design system](https://github.com/bpsprovkaltara/design-system) — UI component
  source. Menara holds a mirror of its shadcn registry (`https://design.kaltarastats.id/r`);
  fix upstream, then pull with `bunx shadcn@4.22.1 add @bps/<item> --overwrite` (see
  AGENTS.md).

### License

Private — internal use by BPS Provinsi Kalimantan Utara. No public license granted.
