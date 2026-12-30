# Menara architecture

This document describes the current source; ADRs preserve historical decisions without modifying their bodies.

## Principles

- Domain code is framework-free; repository ports face the domain and adapters implement them.
- The composition root pairs use cases and adapters; delivery requests results rather than constructing repositories.
- Business failures use `Result<T, DomainError>`; typed errors are unwrapped at the HTTP boundary.
- Entities are immutable: factories `create/reconstitute` and changes return new instances.
- Scope queries before data reaches Client Components; do not pass raw PII.

## Tech stack

| Technology | Locked version / source |
|---|---|
| Next.js / React | 16.5.0 / 19.3.1 |
| Prisma / adapter-pg | 7.10.1 / 7.10.1 |
| Design system | BPS shadcn registry copies (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.5 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.4.5) |
| ECharts / Zod | 6.1.0 / 4.6.7 |
| Bun | 1.4.5 (`packageManager`; preinstall rejects pnpm/npm) |
| Runtime / PostgreSQL | Docker `oven/bun:1.4.5-slim` / PostgreSQL 16; CI Bun 1.4.5 / PostgreSQL 16 |

Versions come from `bun.lock`; manifest ranges are not resolved versions. Alias `@/*` points to `src/*`.

## System context

```mermaid
flowchart LR
    User[Admin, Head, Employee] --> Menara[Menara HR]
    Menara --> DB[(PostgreSQL)]
    Workbook[SIMPEG, ABK, PAK workbooks] --> Menara
    Menara -->|employee snapshot and changes| Kinara[Kinara and API consumers]
    Kinara -->|team snapshot and changes| Menara
```

Menara owns employee and organizational facts; Kinara owns work and performance. Their logins are separate. Kinara also owns team data; Menara does not write teams and holds a read copy of membership maintained only by `SinkronkanTim`. Initial snapshot then cursor changes can be triggered by `/sistem/sinkronisasi-tim` or `POST /api/cron/sinkronisasi-tim`. `KinaraTimHttpClient` implements `IKinaraTimClient`; the sole writer `PrismaKinaraTimSyncStore` implements `IKinaraTimSyncStore`. This direction is opposite employee sync: Menara calls Kinara with Bearer `KINARA_SYNC_API_KEY`. See [ADR 0018](adr/0018-kinara-penulis-tim-petugas-layanan-berdiri-sendiri.md).

Menara sends WhatsApp messages to ticket owners through `new-reminder`. `PrismaTiketStore` records the intent in the ticket transaction, `KirimPesanWa` sends it through `NewReminderHttpClient` after the write or from cron, and `POST /api/webhook/new-reminder` records the result. See the D14 amendment in [ADR 0016](adr/0016-layanan-tiket.md).

## Structure and layers

| Layer | Location | Invariant |
|---|---|---|
| Domain | `src/core/` | Entities, use cases, repository ports, errors and services; no Next.js, React, HTTP or Prisma client imports. |
| Shared kernel | `src/shared-kernel/` | Pure `Result<T, DomainError>` without dependencies. |
| Application | `src/application/composition/<domain>.ts` | Composition root; the only place use cases are paired with Prisma adapters. |
| HTTP adapter | `src/interface-adapters/http/` | `withErrorMapping`, `mapErrorToHttp`, `unwrap`, `ok`/`created`/`noContent`. |
| Infrastructure | `src/infrastructure/` | Port implementations, record/entity mappers, auth and workbook pipelines. |
| Delivery | `src/app/`, `src/presentation/components/`, `src/shared/`, `src/types/` | Routes, pages, server actions, components, Zod schemas and presentation helpers; must not import Prisma. |

Dependencies point inward even when execution crosses outward through a port. UI components are under `src/presentation/components/{ui,layout,charts,forms,import}` and hooks/libraries/providers under `src/presentation/`. Shared Zod validation lives in `src/shared/validations`, shared helpers in `src/shared`, and Result in `src/shared-kernel`. The generated Prisma client is in `src/generated/prisma`, imported from `@/generated/prisma/client`.

## Request flow

```mermaid
sequenceDiagram
    actor User
    participant Proxy as proxy.ts
    participant Route as Route handler
    participant Auth as Guard and scope
    participant Root as Composition
    participant UseCase as Use case
    participant Repo as Port / Prisma adapter
    participant DB as PostgreSQL
    User->>Proxy: Request
    Proxy->>Route: Coarse gate
    Route->>Auth: Active session, role, object permission
    Route->>Route: Zod safeParse
    Route->>Root: resolveXxxUseCase
    Root->>UseCase: execute(input)
    UseCase->>Repo: Access through port
    Repo->>DB: Query / transaction
    DB-->>Repo: Record
    Repo-->>UseCase: Entity / DTO
    UseCase-->>Route: Result
    Route-->>User: unwrap + ok/created/noContent
```

`requireSession`, `requireWrite` and `requireRole` throw typed errors, not `NextResponse`. Pages use `requirePageRole` for redirects, or `requirePageSession` when every role may open them; never raw `auth()`. KEPALA-scoped data uses `requireScoped(roles)` / `requireScopedPage(roles)`; tri-state scope is `null` unrestricted, `[]` valid empty, and `string[]` a subtree. Use `scopeKepalaKosong` to test emptiness. `scopeUntukSession` is for pages with their own guard such as `/dashboard`. `withErrorMapping` maps typed errors to 400/401/403/404/409 and unknown exceptions to 500. Pages and server actions use composition resolvers; actions revalidate/redirect after mutation.

Employee mutation and `PegawaiChangeLog` share one transaction with an advisory transaction lock. ABK/PAK imports always use preview → blocker-free plan → atomic apply; PAK uses SHA-256 batch identity and `alreadyApplied`. Snapshot consumers retain one `snapshotCursor`; changes consumers commit local upserts before advancing `nextCursor`.

## Security model

Roles are SUPER_ADMIN, ADMIN, KEPALA and PEGAWAI. NextAuth JWT sessions are still checked against the active account, its database `activeRole` and its employee link: a linked employee must be `AKTIF` or `CUTI` and not soft-deleted. An active account without a link (emergency admin) passes. With `ACCOUNTS_SSO_ENABLED=true`, Accounts OIDC (PKCE, state, nonce) maps the verified `menara_id` claim to `User.pegawaiId` and never matches email or creates an account; that session ends 12 hours after sign-in, however much it is used. While SSO is on, `proxy.ts` sends signed-out page visits to `/login`, which checks the Accounts session once with `prompt=none` (`/auth/sso/start`; a 60-second `sso_probe` cookie stops loops) and deletes a session cookie the database no longer accepts. `/login` shows the SSO-first button opening a new tab (`mode=tab` with `rid`) that completes via `/auth/sso/complete` (server-verified via `refreshSessionUser`) and `BroadcastChannel('bps-sso-auth')`, while local credentials sit behind `?local=1` (*Akses admin darurat*) governed by `ACCOUNTS_ALLOW_PASSWORD_LOGIN` (`true` vs `emergency_only`) and audited as `emergency_local_login` in `AuditLog`. `GET /api/auth/callback/accounts` is wrapped to keep `next`, map errors to `sso_error`, retry a failed `state`/PKCE once and answer within 5 seconds when Accounts does not. `GET /auth/sso/logout` (the sidebar Keluar button) ends the Menara session and, for SSO sessions, the Accounts session. Only SUPER_ADMIN/ADMIN are in `WRITE_ROLES`. KEPALA is scoped to the subtree led; `[]` is valid empty scope with an explicit empty state, while `null` is unrestricted only for allowed non-KEPALA roles. Check actor and object scope together.

The proxy matches `/api/v1/:path*`, `/api/internal/:path*`, `/login` and every `(dashboard)` page. Pages other than `/dashboard` are gated there only while SSO is on, so that the requested page survives login. Each route still authorizes independently. Sync uses hashed Bearer API keys scoped `pegawai:read`. Internal lookup supports Bearer and legacy `X-Internal-Api-Key`; both payloads use sync data minimization. Address, birth date, religion, role and kinaraUserId are not exposed; phone is restricted. Do not log payloads, full NIP or credentials.

## External integrations

- BPS design-system components are committed shadcn registry copies (`https://design.kaltarastats.id/r`) in `src/presentation/components/ui/`, `.../patterns/`, `src/presentation/hooks/use-toast.ts`, `src/presentation/hooks/use-persisted-collapsed.ts`, `src/presentation/lib/utils.ts` and `src/styles/bps-tokens.css`. Installation, CI and Docker need no token; registry access is needed only for `bunx shadcn@4.22.1 add @bps/<item> --overwrite`.
- Workbook parse failures, unknown references, conflicts and canonical drift appear as reports/blockers before apply.
- Team sync uses `KINARA_BASE_URL`/`KINARA_SYNC_API_KEY`; either missing disables outgoing calls. One writer holds a fenced lease; each changes page and cursor advance share one transaction. Payloads and keys are not logged. `PrismaRiwayatTimQuery` reads team history from the copy; service ticket access uses `petugas_layanan`, not teams.
- Sync uses idempotent state snapshots and tombstones, not diffs or hard deletes; never advance a cursor when the replica transaction fails.
- A database failure gives public `GET /api/health` a degraded 503 response without the domain envelope.

## Lint contract

Sources: `eslint.config.mjs` and `eslint.legacy-allowlist.mjs`. `CORE_LAYER_ALLOWLIST` and `APP_LAYER_ALLOWLIST` are empty, maximum 0; `API_ORCHESTRATION_ALLOWLIST` names 11 paths and `SIZE_ALLOWLIST` names 2. Lists and maxima must remain consistent; legacy exceptions only shrink and permanent orchestration exceptions must not increase without a decision.

Guards use `no-restricted-imports` and counters. Escape `(group)`/`[param]` for minimatch. Edit scoped entries and do not remove `SIZE_ALLOWLIST` when cleaning layer exceptions.

## Design decisions

- Clean Architecture keeps the HR domain testable without DB or Next.js.
- Credentials with bcrypt/JWT provide standalone login; session role/status is refreshed from the database.
- The pg adapter connects Prisma 7 to PostgreSQL; generated clients are not tracked.
- Numerical/regulatory references are tabled; projections/gaps are computed and annual data uses long format.
- Indonesian domain vocabulary follows office nomenclature.
- Canonical position and alias catalogs distinguish spelling from nomenclature changes. An employee's official position may legitimately differ from the formation seat.
- Menara does not own work-team data (ADR 0018); an employee's organizational address is the satker, and Bagian/Subbagian is not a second unit address.

See historical [ADRs](adr/), the active unit-head decision [ADR 0014](adr/0014-kepala-unit-dari-jabatan-resmi.md), and the future [foundation direction](fondasi-kepegawaian.md).

## Exceptions

Named lint orchestration exceptions cover health, internal employees, sync snapshot/changes, audit, HR dashboard statistics, ABK/PAK pipelines and employee roster sync/preview/apply; they are not a precedent for new CRUD. `src/core/services/pegawai-change-log.ts` is an advisory-locked transactional outbox and must remain atomic. Page-data use cases wrap combined screen queries so filters/scope do not move into pages.

See [DESIGN](../DESIGN.md) for visual/navigation contracts and [api](api.md) and [sync-api](sync-api.md) for API contracts.
