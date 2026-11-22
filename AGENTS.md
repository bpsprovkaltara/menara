# Agent Guide — Menara

The Staff Information System (Sistem Informasi Kepegawaian) of BPS Provinsi Kalimantan Utara: staff data,
ABK/staffing formation, promotion and PAK, transfers, study assignments, staff
documents, and the leadership dashboard. Applies to the whole repository and to any
agent. Keep changes as small as possible, data security comes first, and Clean
Architecture is maintained.

## Project identity

Menara is the staff information system of BPS Provinsi Kalimantan Utara, with the Next.js App Router, a TypeScript domain, Prisma/PostgreSQL, and the BPS Design System. This guide applies to any agent.

## Stack

Versions and tech stack: see `docs/architecture.md` (the Tech stack section) and `README.md`.

## Commands

| Script | Verbatim command |
|---|---|
| `bun run dev` | `next dev -p 3002` |
| `bun run build` | `next build` |
| `bun run start` | `next start -p 3001` |
| `bun run lint` | `eslint` |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run db:generate` | `prisma generate` |
| `bun run db:push` | `prisma db push` |
| `bun run db:migrate` | `prisma migrate dev` |
| `bun run db:seed` | `tsx prisma/seed.ts` |
| `bun run db:import` | `tsx prisma/import-pegawai.ts` |
| `bun run db:bundle-scripts` | `node scripts/bundle-db-scripts.mjs` |
| `bun run db:import-abk` | `tsx scripts/import-abk.ts` |
| `bun run db:backfill-katalog-jabatan` | `tsx scripts/backfill-katalog-jabatan.ts` |
| `bun run db:import-pak` | `tsx scripts/import-pak.ts` |
| `bun run db:backfill-changelog` | `tsx prisma/backfill-pegawai-changelog.ts` |
| `bun run db:migrate-skp` | `tsx scripts/migrate-skp-to-ak-bulanan.ts` |
| `bun run api-client:create` | `tsx prisma/create-api-client.ts` |
| `bun run db:studio` | `prisma studio` |
| `bun run test` | `bun --bun vitest run` (projects `unit` + `integration`) |
| `bun run test:unit` | `bun --bun vitest run --project unit` |
| `bun run test:integration` | `bun --bun vitest run --project integration` |
| `bun run test:coverage` | `bun --bun vitest run --coverage` (the gate that CI runs) |
| `bun run test:watch` | `bun --bun vitest` |
| `bun run test:e2e` | `playwright test` |
| `bun run check` | `bun run lint && bun run typecheck && bun run test:unit` |

All commands are run from the repository root. Prerequisites: Bun 1.3.14, PostgreSQL on the host (the development database `menara` and a separate test DB per worktree). Install needs no GitHub token. The environment copy steps are in `README.md` and `docs/development.md`.

`db:migrate`, `db:push`, seed/import/backfill, and creating an API client
**change external state**. Being listed here does not mean they may be run;
they need an explicit request and a `DATABASE_URL` verification first.

## Source of truth

The order when sources differ: (1) the user's current request and the security
invariants in this document; (2) `package.json`, `bun.lock`, `next.config.ts`,
`tsconfig.json`, `prisma.config.ts`, `prisma/schema.prisma`, migrations,
`vitest*.config.ts`; (3) the actual implementation and tests in `src/` and `tests/`;
(4) `README.md` and the ADRs.

Old documents may lag behind. A real example: references to `middleware.ts` or a guard
that returns a `NextResponse` are **not** the application's current pattern. Follow the
active code/config and report the documents that need updating. Do not invent
features, commands, endpoints, CI gates, or coverage guarantees.

## Structure / Layers

The Clean Architecture layers, dependency direction, request flow, and lint contract: see `docs/architecture.md`.

## Invariants and flows

### Design System navigation

In-app navigation uses the adapter `src/presentation/lib/ds-link.tsx`
(`renderNavLink`, `AppLinkButton`, `RowDetail`, `AppTablePagination`). Do not use a raw
`href` on the design system's `RowDetailLink` / `LinkButton` / `FilterChips` /
`TablePagination` — that becomes an `<a>` and reloads the document.
Destructive confirmation uses `ConfirmDialog`. Sibling route tabs use
`SectionTabs`. Do not fork patterns that already exist in the design system
(`SectionCard`, overlays, pagination). The chrome contract is in the design-system repository, `docs/consumer-chrome.md` (https://github.com/bpsprovkaltara/design-system). That file is not part of the registry copy; if it is not available, follow `src/presentation/lib/ds-link.tsx` and `DESIGN.md`.

### API routes

`proxy.ts` at the root is a coarse gate — **not** `middleware.ts`. The matcher is currently
`/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`. The proxy is not a
replacement for authorization: every route and Server Function still checks permission
itself, including object-level.

A new route in `src/app/api/v1/` follows the order
`guard → parse/validate → resolve/execute → unwrap → response helper`:

- `requireSession`, `requireWrite`, `requireRole` throw a typed
  `AuthenticationError`/`AuthorizationError`; a guard does not return a
  response.
- A route does not import `NextResponse`. Success goes through `ok`/`created`/`noContent`,
  and errors are mapped by `withErrorMapping`. `NextResponse` is only a detail in the response
  adapter and the proxy.
- Query: `schema.safeParse(Object.fromEntries(req.nextUrl.searchParams))`.
- An entity is serialized with `toJSON()`; list metadata becomes the second argument `ok(data, meta)`.
- A stable error code → 400/401/403/404/409; an unknown throw → 500.
- A Server Component uses `requirePageRole()`, which does a redirect. An HTTP route
  uses the typed error guard. **Do not swap the semantics of the two.**

### Auth, roles, and the KEPALA scope

The active roles are `SUPER_ADMIN`, `ADMIN`, `KEPALA`, `PEGAWAI`. A guard re-reads
`activeRole` from the database and rejects inactive/soft-deleted users.
`SUPER_ADMIN` full write including superadmin-only actions · `ADMIN` HR read/write
and manages the KEPALA/PEGAWAI roles · `KEPALA` the dashboard and explicit leadership
workflows, **not a member of `WRITE_ROLES`** · `PEGAWAI` the
employee-facing area, mainly `/saya`, without implicit administrative dashboard access.

For KEPALA, data that must be restricted is fetched through the gate
`requireScoped(roles)` (route/Server Function) or `requireScopedPage(roles)`
(Server Component), which returns `{ session, scope }`; check an empty scope
only with `scopeKepalaKosong(scope)`. `string[]` = the unit subtree that is led. `[]` is a **valid
empty scope** — show an explicit `scope-empty-state`; never turn it
into an unbounded query and do not show an empty table without an explanation.
`null` means no restriction and is only relevant for the non-KEPALA roles that
are allowed. For promotion recommendations and proposals, the actor permission and the object
scope are checked **together**.

`unit_kerja.kepala_id` is only written through `TetapkanKepalaUnit` (an admin action recorded in the audit). The candidate must be active, registered in that unit, and `Pegawai.jabatanId === UnitKerja.jabatanKepalaId`. The flag `Jabatan.pimpinanUnit` is a catalog attribute; the old flag `kepalaSatker` has been revoked. The definitive requirement is still a decision of the next foundation part, not an active gate. Head drift is warned about, not an automatic access revocation. See [ADR 0014](docs/adr/0014-kepala-unit-dari-jabatan-resmi.md).

### Sync API, transactional outbox, tombstones, and PII

Menara is the source of truth of staff data. Consumers use a per-client Bearer API key
stored as a hash, with the scope `pegawai:read`.

- Initial load `GET /api/sync/v1/pegawai/snapshot`, keyset pagination —
  the `snapshotCursor` from the first page **is kept the same** until all
  pages are done.
- Incremental `GET /api/sync/v1/pegawai/changes?since=<cursor>`. A monotonic decimal
  cursor; a cursor ahead of the high-water mark is a validation error.
- The changes payload is a **state snapshot, not a diff**. The consumer does an idempotent
  upsert → commits the local transaction → only then stores `nextCursor`.
- A staff mutation and its `PegawaiChangeLog` entry **must be written in the same
  database transaction** through `src/core/services/pegawai-change-log.ts`.
  An advisory transaction lock keeps the cursor order equal to the commit order. This is the
  transactional outbox pattern — do not separate the data write and the changelog, and do not
  write a staff mutation outside this pattern.
- A soft delete is sent as a **tombstone** `action: "DELETE"` / `deleted: true`.
  The consumer marks it inactive, and does **not** hard delete, because historical relations
  must stay valid.
- Data minimization: address, date of birth, and religion are not exposed; `nomorHp`
  is restricted data. Adding an internal field or PII needs a real need, a threat
  review, a scope, and a contract change. Do not log the sync payload or credentials.

### ABK and PAK import

A multipart field `file`, only `.xls`/`.xlsx`, at most 20 MB, the Node runtime,
only `SUPER_ADMIN`/`ADMIN`. The flow is always `preview` before `apply`; `apply`
rebuilds the plan from the file and fails if a blocker remains.

- **ABK** — the parser in `src/infrastructure/abk/`; staff matching by exact match
  or an approved override, with detection of satker conflicts and unmatched rows.
  The plan covers the staffing formation, the needs with their level details, and the assignments. Apply
  only without blockers, all in one Prisma transaction.
- **PAK** — validation of anchors, position/rank/AK references, conflicts, rejected
  rows, and canonical drift. **The SHA-256 of the file is the batch identity**: the same
  `APPLIED` batch produces `alreadyApplied`, not a duplicate. The reference update, the creation of the
  `PenetapanPak` anchor, the audit log, and the batch status are in
  one transaction.
- A stored report and a preview response **must mask NIP/PII**.

### Position catalog

A position name is a **reference**, not text. `Jabatan` (a unique canonical name,
family, type, level) plus `JabatanAlias` (alternative spellings that are already
normalized) is the only source. `rumpun` (family) is the name without the level —
the three Statistisi levels share the family "Statistisi" — and is used to
group the staff structure by field of expertise. `FormasiJabatan.jabatanId` is required and that table
**no longer stores** `namaJabatan`/`jenisJabatan`/`jenjangJabatanId` —
the three are read through the relation, so every query that shows a seat name
must include `jabatan`. `Pegawai.jabatanId` is permanently nullable because
some rosters only write "Staf ...".

`UnitKerja.jabatanKepalaId` points at the official head-of-unit position with the flag `Jabatan.pimpinanUnit`. The General Division/Sub-division is an organic team, using `TimKerja.jabatanKetuaId`; staff are still addressed to the satker through `unitKerjaId`. The team chair scope does not yet widen the KEPALA satker scope.

All type/level derivation and spelling normalization is in
`src/shared/utils/jabatan.ts` — do not create a new spelling table elsewhere.
A source name that is not yet known at import is a **blocker**, not a new catalog
row; resolve it by adding an alias through `/perencanaan/jabatan`.
Staff placement is **never** derived from the text `Pegawai.jabatan`.
See `docs/adr/0010-katalog-jabatan-kanonis.md`.

## Security

Secrets only from the environment — do not hardcode, print, log, or put
`.env` into a diff. Queries through Prisma/parameterized; raw SQL must be parameterized.
Verify authentication, actor authorization, object-level scope, and the
soft delete status. **Do not weaken `proxy.ts`, route guards, the API-client scope,
upload validation, or masking just to make a test pass.** PAK/ABK mutations, audit
logs, the outbox, and related status changes must be atomic. A public error
must not leak a stack, SQL, credentials, or PII; diagnostic details
only on the server and still without PII.

The integration test database is only on localhost/127.0.0.1, named
`menara_<slug>_test`, derived by the globalSetup from the worktree
(`tests/helpers/menara-test-db.ts`, guard `^[a-z0-9_]+_test$`) — not a shared
development DB, not production. See `docs/testing.md`.

UI: build from the BPS design system, local composites in
`src/presentation/components/app/`, layout chrome in
`src/presentation/components/layout/`. All charts
go through the wrapper `src/presentation/components/charts/echart.tsx` — do not import `echarts`
directly in a page/feature. One Zod schema from `src/shared/validations/` is shared
by the form and the route if the contract is the same. Keep semantic HTML, labels,
keyboard/focus, contrast, loading/empty/error states, responsiveness, and
reduced motion. A side toolbar or right-edge button must be flush to the right edge of the
viewport with the effect of being partly cut off. Do not carry unscoped data
to a Client Component — filter on the server/use case first.

The design system components are **a copy of the BPS shadcn registry**
(`https://design.kaltarastats.id/r`, ADR 0003 in the design-system repo), not an
npm package: `src/presentation/components/ui/`, `src/presentation/components/patterns/`,
`src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`,
`src/presentation/lib/utils.ts`, and `src/styles/bps-tokens.css`. That copy is
ignored by ESLint and coverage, and **must not be edited here**: fix it in the
design-system repo, then pull it with
`bunx shadcn@4.22.1 add @bps/<item> --overwrite` and review the diff. Import per
module, for example `import { Button } from "@/presentation/components/ui/button";`.
Menara-specific components are written in `src/presentation/components/app/` or another
feature folder, not in `ui/`.

Vulnerability reporting goes through the maintainers' private channel; the official contact and SLA are not maintained yet — to be filled in by the operator. Do not open a public issue containing exploit details, credentials, NIP, or staff data. A private report includes the component, reproduction steps with synthetic data, the impact, and the environment without secrets. Do not claim rate limits, CORS, or a reporting contact that has not been configured.

## Working method

Minimum flow: understand the context, make a targeted change, verify according to
the impact, review, then report the result and its limits. Tools or skills that happen to be
installed may help; colleagues finish work through the commands and
processes in this repo.

- Understand the context from code, tests, package scripts, and the diff. Search first; read
  a large file in full only when needed.
- State assumptions that could change the outcome. If an ambiguity touches the
  contract, data, permissions, or architecture: stop and ask for a decision.
- Check the working tree before editing; do not overwrite other people's changes.
- TDD for bugs and new logic: a failing reproduction → minimum implementation →
  refactor without changing behavior.
- Implementation order: domain entity/port (if needed) → use case/helper tests →
  Prisma adapter + mapper → Zod schema → `application/composition/` wiring →
  API route → UI.
- **Do not answer from memory of an old Next.js version's API.** The installed version is
  `16.4.4`. Read `node_modules/next/dist/docs/` then check `src/app/api/`,
  `proxy.ts`, and the tests. If `node_modules` is absent, state the limitation and
  ask permission to use the official documentation of the exact version.
- Validate at the boundary, immutable domain objects, typed errors; do not swallow errors.
- Follow the existing document headings. Session artifacts are not committed.
- Run the narrowest test first, then proportional checks
  ([Verification](#verification)). Report the commands that were run, skipped, and the
  blockers — do not claim checks that were not run.

### Cross-agent workflow

If `../../WORKFLOW.md` exists, this repo lives in the owner's workspace: read and follow the relevant workspace rules as an addition. If it does not exist, the instructions in this repo are enough; the absence of workspace docs or tools is not a blocker to developing the project.

The invariants, security, and verification in this file still apply in both
environments. If an additional rule conflicts with a repo rule, explain the
conflict. Do not weaken the invariants, security, or verification.

Independent review before handoff. If the session runs in herdr, review
through the annotator and handle `request_changes` or `reject` before
continuing.

## Verification

| Change | Minimum verification |
|---|---|
| Pure helper/entity/use case | a targeted unit test + invalid/boundary cases; `bun run check` |
| Route, validation, authz | route/guard tests, error/success status and envelope; `bun run check` |
| Prisma repository/schema/migration | mapping/integrity tests; `db:generate` if the schema changes; `bun run test:integration` only against the worktree test DB; review the migration SQL |
| Sync payload/route/outbox | contract/route tests + `bun run test:coverage` (the 80% sync gate); if locking/transactions change, `bun run test:integration` |
| ABK/PAK import | parser, plan, boundary, database-import tests; verify preview/apply, blockers, idempotency, transactions, PII masking |
| KEPALA role/scope | `tests/authz.test.ts`, `tests/roles.test.ts`, actor/scope tests, and the empty-scope behavior |
| UI/chart/form | relevant presenter/helper tests, `bun run check`, a manual check of responsiveness/keyboard/loading/empty/error; role/navigation changes: `bun run test:e2e` (the role-matrix smoke) |
| Cross-feature | targeted checks first, then `bun run check` and `bun run test:coverage` |

`vitest.config.ts` enforces two coverage gates through `bun run test:coverage`:
a global threshold for all of `src/` and `proxy.ts` at the measured baseline
(see `docs/testing.md`; promotion to the 80% target is through reviewed edits, CI does not rewrite the numbers), and an 80% threshold of
lines/functions/statements/branches specifically for
`src/core/services/pegawai-change-log.ts` and
`src/app/api/sync/v1/pegawai/{changes,snapshot}/route.ts`. The target >=80%
applies to new/changed code; the global 80% has not been reached.

For documentation only: `git diff --check`, the heading order, links inside the repo, and that commands match the manifest and CI. No app build or test is needed.

## Definition of Done

The requirement and acceptance criteria are met without changes outside the scope ·
input boundaries, authorization, object scope, typed errors, transactions, and sensitive
data are handled according to the risk · new/changed tests cover the happy path,
invalid input, and relevant edge cases · the target >=80% of new/changed code is assessed,
and the 80% sync gate stays green if the sync surface is touched · targeted tests pass,
typecheck/lint/full tests are run according to the matrix or every skip is explained ·
the diff is free of whitespace errors, secrets, PII, generated noise, and other people's
changes · docs/ADRs are updated if a contract or architecture decision changes ·
no commit, push, merge, destructive operation, or database mutation by an
agent · the final report names the changed files and the actual verification evidence.

## References

- `README.md` — documentation map
- `PRODUCT.md` — product facts
- `DESIGN.md` — visual language and chrome
- `docs/architecture.md` — layers, dependencies, lint
- `docs/api.md` — the `/api/v1` and `/api/sync/v1` endpoints
- `docs/sync-api.md` — the staff snapshot/changes contract
- `docs/database.md` — schema and data access
- `docs/development.md` — setup and scripts
- `docs/testing.md` — test DB, coverage, E2E
- `docs/operations.md` — deploy and runbook
- `docs/glossary.md` — domain terms
- `docs/fondasi-kepegawaian.md` — ownership of staff/position facts
- `docs/layanan-kepegawaian.md` — the service product contract
- `docs/modules/` — specs per module (`*-plan.md` = a plan, not a contract)
- `docs/adr/` — architecture decisions (the history is kept)
- `docs/agents/` — issue tracker, triage, domain docs

<!-- SKILL-ROUTING:START -->
## Skills

`.claude/skills/` is not part of the clone, except `verify-menara`, which is tracked by git.
This block is maintained by hand. Use a skill only if it is installed. The work in the right column is still done without that skill.
Visual changes follow [DESIGN.md](DESIGN.md) and the BPS design system
(the registry copy in `src/presentation/components/ui/`).

| Skill | Work |
|---|---|
| `prisma-cli` | Migrations, seed, `db push`, and generate use the `bun run db:*` scripts and `docs/development.md`. A database mutation still needs an explicit request and a `DATABASE_URL` check. |
| `prisma-client-api` | Queries that touch relations, `$transaction`, or result types follow the existing adapters and mappers and `docs/database.md`. Do not compose them from the memory of another version. |
| `vercel-composition-patterns` | A component API reused across modules follows the components in `src/presentation/` and `DESIGN.md`. |
| `verify-menara` | Proves a feature as a user would use it: launch on a free port with a `_verify` test DB, headless Playwright, evidence in `test-results/verify/<feature-id>/`. Required for the complex/high-risk tier. Drive evidence may only be reused if the source revision (including the local diff), the scope, and the environment are the same and the original artifacts are available. The feature map is in `.claude/skills/verify-menara/features/`. |
| `vercel-react-best-practices` | Server/Client Component performance: avoid fetch waterfalls, unnecessary re-renders, and a client bundle that carries server work. Measure from the patterns that already exist in `src/app` and `src/presentation`. |

<!-- SKILL-ROUTING:END -->

## Agent skills

Configuration for the Matt Pocock engineering skills (`to-tickets`, `to-spec`,
`triage`, `grill-with-docs`, `improve-codebase-architecture`, `wayfinder`).
The repo invariants above still apply; the files below only say where
issues, labels, and domain documents live.

### Issue tracker

GitHub Issues at `bpsprovkaltara/menara` through `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

Five default labels: `needs-triage`, `needs-info`, `ready-for-agent`,
`ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` at the root (does not exist yet, created lazily by
`domain-modeling`), the glossary at `docs/glossary.md`, ADRs in `docs/adr/`.
See `docs/agents/domain.md`.
