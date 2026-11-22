# Menara Architecture

The architecture contract refers to the current source, including WIP; the ADRs keep historical decisions without changing their content.

## Principles

- The domain is framework-free; the repository port faces the domain, and the adapter implements the port.
- The composition root pairs use cases and adapters; delivery asks for results, it does not create repositories.
- Business failures use `Result<T, DomainError>`; the typed error is unwrapped at the HTTP boundary.
- Entities are immutable: `create/reconstitute` factories, a change produces a new instance.
- Query scoping is done before data enters a Client Component; PII is not carried raw.

## Tech stack

| Technology | Locked version / source |
|---|---|
| Next.js / React | 16.4.4 / 19.2.8 |
| Prisma / adapter-pg | 7.8.0 / 7.8.0 |
| Design System | A copy of the BPS shadcn registry (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.0 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.3.14) |
| ECharts / Zod | 6.1.0 / 4.6.7 |
| Bun | 1.3.14 (packageManager; pnpm/npm are rejected by `preinstall`) |
| Runtime / PostgreSQL | Docker `oven/bun:1.3.14-slim` / Postgres 17; CI Bun 1.3.14 / Postgres 16 |

The dependency versions above come from `bun.lock`; manifest ranges are not resolved versions. The alias `@/*` points at `src/*`.

## System context

```mermaid
flowchart LR
    Pengguna[Admin, Head, Staff] --> Menara[Menara HR]
    Menara --> DB[(PostgreSQL)]
    Workbook[SIMPEG, ABK, PAK workbooks] --> Menara
    Menara -->|staff snapshot and changes| Kinara[Kinara and API consumers]
```

Menara owns the staff/organization facts; Kinara owns work and performance. The logins of the two are separate. Team sync integration is a historical product direction, not an active endpoint contract yet.

## Structure and layers

| Layer | Location | Invariant |
|---|---|---|
| Domain | `src/core/` | Entities, use cases, repository ports, domain errors, domain services. Framework-free: does not import Next.js, React, HTTP, or the Prisma client. |
| Shared kernel | `src/shared-kernel/` | A pure `Result<T, DomainError>` without dependencies. |
| Application | `src/application/composition/<domain>.ts` | The composition root — the only place use cases are paired with Prisma adapters. May import domain + infrastructure; that is its job. |
| HTTP adapter | `src/interface-adapters/http/` | `withErrorMapping`, `mapErrorToHttp`, `unwrap`, `ok`/`created`/`noContent`. |
| Infrastructure | `src/infrastructure/` | Port implementations (Prisma repository/query), record → entity mappers, auth, the workbook pipeline. |
| Delivery | `src/app/`, `src/presentation/components/`, `src/shared/`, `src/types/` | Routes, pages, server actions, components, Zod schemas, presentation helpers. **Must not import Prisma** — see the gate below. |

The dependency direction is always inward. Execution may cross layers outward
(a route calls a use case), but an import must not reach inward past its
boundary from outside.

The UI is in `src/presentation/components/{ui,layout,charts,forms,import}`; hooks/lib/providers in `src/presentation/`. Zod validation in `src/shared/validations`, cross-feature helpers in `src/shared`, Result in `src/shared-kernel`. The generated Prisma client is in `src/generated/prisma`, imported as `@/generated/prisma/client`.

## Request flow

```mermaid
sequenceDiagram
    actor Pemakai as User
    participant Proxy as proxy.ts
    participant Route as Route handler
    participant Auth as Guard and scope
    participant Root as Composition
    participant UseCase as Use case
    participant Repo as Port / Prisma adapter
    participant DB as PostgreSQL
    Pemakai->>Proxy: Request
    Proxy->>Route: Coarse gate
    Route->>Auth: Active session, role, object permission
    Route->>Route: Zod safeParse
    Route->>Root: resolveXxxUseCase
    Root->>UseCase: execute(input)
    UseCase->>Repo: Access through the port
    Repo->>DB: Query / transaction
    DB-->>Repo: Record
    Repo-->>UseCase: Entity / DTO
    UseCase-->>Route: Result
    Route-->>Pemakai: unwrap + ok/created/noContent
```

The guards `requireSession/requireWrite/requireRole` throw a typed error, not a `NextResponse`. A page uses `requirePageRole` for a redirect. KEPALA-scoped data uses `requireScoped(roles)` / `requireScopedPage(roles)`; the tri-state `scope` (`null` unbounded, `[]` a valid empty, `string[]` a subtree) is only interpreted through `scopeKepalaKosong`. `scopeUntukSession` is only for pages with their own guard (`/dashboard`). `withErrorMapping` maps errors 400/401/403/404/409 and unknown exceptions to 500. A page/server action uses a composition resolver; an action does revalidate/redirect after a mutation.

A staff mutation and its PegawaiChangeLog are one transaction with an advisory transaction lock. An ABK/PAK import is always preview → a plan without blockers → an atomic apply; PAK uses the SHA-256 batch and `alreadyApplied`. A snapshot consumer stores one snapshotCursor; a changes consumer commits the local upsert before nextCursor.

## Security model

Application roles: SUPER_ADMIN, ADMIN, KEPALA, PEGAWAI. The NextAuth JWT session is still verified against the active account and the database activeRole. WRITE_ROLES is only SUPER_ADMIN/ADMIN. KEPALA uses the unit subtree it leads; `[]` is a valid scope with an explicit empty state, `null` is unbounded for the permitted non-KEPALA roles. The actor and the object scope must be checked together.

The proxy matcher: `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`; every route still authorizes itself. Sync uses a hashed Bearer API key with the scope pegawai:read. The internal lookup supports Bearer and the legacy header X-Internal-Api-Key; both payloads use the sync minimization. It does not expose address, date of birth, religion, role, kinaraUserId; nomorHp is restricted. Do not log payloads, a full NIP, or credentials.

## External integrations

- DS components are a copy of the BPS shadcn registry (`https://design.kaltarastats.id/r`) committed in the repo (`src/presentation/components/ui/`, `.../patterns/`, `src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`, `src/presentation/lib/utils.ts`, `src/styles/bps-tokens.css`). Install, CI, and Docker need no token; the registry is only accessed at `bunx shadcn@4.22.1 add @bps/<item> --overwrite`.
- A workbook that fails parsing, an unknown reference, a conflict, or canonical drift becomes a report/blocker before apply.
- Sync uses an idempotent state snapshot and tombstones, not a diff or hard delete; do not advance the cursor when the replica transaction fails.
- A failed database gives GET /api/health 503 degraded; this public endpoint does not use the domain envelope.

## Lint contract

Source: `eslint.config.mjs`, `eslint.legacy-allowlist.mjs`. CORE_LAYER_ALLOWLIST and APP_LAYER_ALLOWLIST are empty, MAX 0. API_ORCHESTRATION_ALLOWLIST holds 11 named paths; SIZE_ALLOWLIST holds 2 paths. The lists/MAX must be consistent and legacy exceptions may only shrink; permanent orchestration exceptions must not grow without a decision.

The fence uses no-restricted-imports and counters. `(group)`/`[param]` must be escaped for minimatch. Edit the scoped entries; do not delete SIZE_ALLOWLIST when cleaning layer exceptions.

## Design decisions

- Clean Architecture keeps the HR domain testable without a DB/Next.js.
- Credentials + bcrypt/JWT provide a standalone login; the session still refreshes the role/status from the DB.
- The pg adapter provides the PostgreSQL connection through Prisma 7; the generated client is not tracked.
- Numeric/regulation references are tabulated; projections/gaps are computed, yearly data is stored in long format.
- Indonesian domain vocabulary keeps compatibility with the office nomenclature.
- The canonical position/alias catalog distinguishes spelling from a nomenclature change. An employee's official position and a formation seat can legitimately differ.
- A team is an org-wide definition with catalog slots and time-bound membership; a Division/Sub-division is an organic team, not a second unit address.

Historical details: [ADR](adr/); the active decision on the unit head: [ADR 0014](adr/0014-kepala-unit-dari-jabatan-resmi.md); the next foundation direction: [fondasi](fondasi-kepegawaian.md).

## Exceptions

The named orchestration exceptions in lint cover health, internal pegawai, sync snapshot/changes, audit, the HR statistics dashboard, the ABK/PAK pipeline, and the staff roster sync/preview/apply. These are not a new CRUD precedent. `src/core/services/pegawai-change-log.ts` is the transactional outbox service that must stay atomic/advisory-locked. Combined screen queries are wrapped by a page-data use case so that the filter/scope does not move into the page.

The visual/navigation contract is in [DESIGN](../DESIGN.md); the API contract in [api](api.md) and [sync-api](sync-api.md).
