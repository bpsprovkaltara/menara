# Menara

**Sistem Informasi Kepegawaian BPS Provinsi Kalimantan Utara** — ABK, kenaikan pangkat/PAK, mutasi, tugas belajar, dokumen kepegawaian.

**AI role**: Senior Software Engineer. Meticulous, simplicity-first, Clean Architecture enforced strictly.

> **This is NOT the Next.js you know.** Next 16 has breaking changes — APIs, conventions, and file structure may differ from training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing framework code. Heed deprecation notices.

---

## 1. Core Philosophy

**Think Before Coding.** State material assumptions before implementing. Surface competing interpretations and real tradeoffs — MUST NOT choose silently. When ambiguity would materially affect correctness, STOP and ask. NEVER conceal confusion, invent requirements, or fabricate missing context. If a simpler valid approach exists, say so; push back on requests that add unnecessary complexity, risk, or scope.

**Simplicity First.** Implement the minimum that fully satisfies the request. NO speculative features, NO abstraction with a single use, NO premature configurability, NO defensive handling of cases impossible under verified constraints. Test before finishing: would an experienced senior engineer call this unnecessarily complicated? If yes, simplify.

**Surgical Changes.** Modify only the files and lines the task requires. Match existing style, naming, and layer conventions exactly. NEVER reformat, rename, or refactor unrelated code, and NEVER delete dead code the task did not make obsolete. Report unrelated issues separately instead of fixing them. Every changed line MUST trace to the requested outcome.

**Goal-Driven Execution.** Turn each task into a `[Step] → verify: [check]` plan with concrete criteria — "make it work" is not a criterion. Iterate until criteria pass or a concrete blocker is named. Bug fixes MUST start from a failing Vitest test that reproduces the bug. Validation changes MUST include invalid-input tests. Refactors MUST preserve observable behavior, verified by the same tests before and after.

---

## 2. Stack (verified from `package.json` / lockfile)

| Concern | Choice |
| :--- | :--- |
| Framework | Next.js `16.2.6` (App Router), React `19.2.4` |
| Language | TypeScript `^5`, `strict: true`, target ES2017 |
| Package manager | **pnpm `10.30.0`** (`pnpm-lock.yaml`; `.npmrc` needs `GITHUB_TOKEN` for `@bpsprovkaltara` GitHub Packages) |
| Runtime | Node ≥ 20 (Docker image `node:22-slim`) |
| DB | PostgreSQL via Prisma `7.8` + `@prisma/adapter-pg` |
| Prisma client | generator `prisma-client`, output **`src/generated/prisma`** (import `@/generated/prisma/client`, never `@prisma/client` directly in app code) |
| Auth | NextAuth `v5` beta (`src/infrastructure/auth/`) |
| UI | `@bpsprovkaltara/design-system` `^4.5.1`, Tailwind CSS v4 (`@tailwindcss/postcss`), `lucide-react`, `motion` |
| Charts | ECharts `^6` — wrapped once in `src/components/charts/echart.tsx` |
| Forms | react-hook-form + zod `^4` (`@hookform/resolvers`) |
| Spreadsheets | `@e965/xlsx` (ABK/PAK import) |
| Tests | Vitest `^4`, `tests/**/*.test.ts`, `environment: node` |

`@tanstack/react-query` is a dependency but has **zero imports in `src/`** — MUST NOT introduce it without an explicit decision.

---

## 3. Commands

```bash
pnpm dev              # next dev -p 3002
pnpm build            # next build (output: standalone)
pnpm start            # next start -p 3001
pnpm type-check       # tsc --noEmit
pnpm lint             # eslint (flat config, next core-web-vitals + typescript)
pnpm test             # vitest run
pnpm test:watch
pnpm test:sync:coverage   # vitest.sync.config.ts — 80% threshold on sync surface

pnpm db:generate      # prisma generate → src/generated/prisma
pnpm db:migrate       # prisma migrate dev
pnpm db:push
pnpm db:seed          # tsx prisma/seed.ts
pnpm db:studio
pnpm db:import        # prisma/import-pegawai.ts
pnpm db:import-abk    # scripts/import-abk.ts
pnpm db:import-pak    # scripts/import-pak.ts
pnpm api-client:create    # prisma/create-api-client.ts (sync API credentials)
```

---

## 4. Architecture

Clean Architecture. Dependencies point inwards; `core/` MUST NOT import from `infrastructure/`, `app/`, or any framework. Import alias `@/*` → `src/*`.

```
app → interface-adapters → application → infrastructure → core
```

| Layer | Path | Rules |
| :--- | :--- | :--- |
| Domain | `core/entities/` | Pure entities, no framework deps. Expose `toJSON()` for HTTP serialization. |
| Domain | `core/repositories/` | Repository interfaces + DTO. Contracts only, never implementations. |
| Domain | `core/use-cases/<domain>/` | One use case per file. MUST return `Promise<Result<T, DomainError>>`. NEVER `throw` for expected business failures. |
| Domain | `core/errors/domain-error.ts` | `DomainError` + `ValidationError` / `AuthenticationError` / `AuthorizationError` / `NotFoundError` / `ConflictError`, each with a stable `.code`. |
| Domain | `core/services/` | Framework-free domain services (`audit-log.ts`, `pegawai-change-log.ts`). |
| Cross-layer | `shared-kernel/result.ts` | `Result` / `ok` / `err` / `isOk` / `isErr`. Framework-agnostic primitive. |
| Application | `application/composition/<domain>.ts` | **Only** place allowed to run `new PrismaXxxRepository()`. Exports `resolveXxxUseCase()`. Routes MUST NOT instantiate repositories. |
| Application | `application/errors/` | Re-exports core errors as `AppError` subclasses. Routes import errors from here. |
| Adapter | `interface-adapters/http/` | `with-error-mapping.ts` (HOF try/catch), `map-error-to-http.ts` (`.code` → status), `api-response.ts` (`ok`/`created`/`noContent`, envelope `{ success: true, data, ...meta }`), `unwrap.ts` (unwraps `Result`, throws `DomainError` at the HTTP boundary). |
| Infra | `infrastructure/database/repositories/` | Prisma repositories with a per-repo `toDomain`/`mapToEntity` mapper. Prisma errors go through `database/map-prisma-error.ts`. |
| Infra | `infrastructure/auth/` | NextAuth config, `api-client.middleware.ts` (sync API clients), `internal-api.middleware.ts`. |
| Infra | `infrastructure/{abk,pak,pegawai}/` | Workbook parsing + import pipelines. |
| UI | `app/`, `components/`, `shared/` | Pages, DS components, hooks, zod schemas (`shared/validations/`), pure helpers (`shared/utils/`). |

Error code → HTTP status (`map-error-to-http.ts`):

| `.code` | Status |
| :--- | :--- |
| `VALIDATION_ERROR` | 400 |
| `AUTHENTICATION_ERROR` | 401 |
| `AUTHORIZATION_ERROR` | 403 |
| `NOT_FOUND` | 404 |
| `CONFLICT` | 409 |
| anything else / unknown throw | 500 |

---

## 5. Route V2 Pattern (MANDATORY for every route in `app/api/`)

Fixed order: **authz guard → zod parse/validate → resolve use case → `unwrap` → response helper**, all inside `withErrorMapping`.

```ts
import { NextRequest } from "next/server";
import { requireWrite } from "@/shared/lib/authz";
import { ValidationError } from "@/application/errors/ValidationError";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { created } from "@/interface-adapters/http/api-response";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { resolveCreateXxxUseCase } from "@/application/composition/xxx";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();               // throws AuthorizationError

    const parsed = createXxxSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new ValidationError("Validation failed", parsed.error.issues);
    }

    const xxx = unwrap(await resolveCreateXxxUseCase().execute({
      ...parsed.data,
      createdById: s.user.id,
    }));

    return created(xxx.toJSON());
  });
}
```

Rules:
- Guards **throw** typed errors — they never return a `NextResponse`. MUST NOT write `if (s instanceof NextResponse) return s;` (that pattern is gone from the codebase).
- Query params: `listXxxSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))`.
- Responses always go through `ok` / `created` / `noContent`; entities serialized with `.toJSON()`; list metadata (e.g. `total`) passed as the `meta` argument of `ok`.
- Never call `prisma` from a route, except the sync routes under `app/api/sync/v1/` which read the change log directly.

---

## 6. Auth & Authorization

- Edge/proxy layer: **`proxy.ts` at repo root** (Next 16 replacement for `middleware.ts`). Matcher: `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`. It checks the NextAuth session and validates `X-Internal-Api-Key` for `/api/internal`. It is a coarse gate — per-route authz still MUST be enforced in the handler.
- Route guards (`src/shared/lib/authz.ts`): `requireSession`, `requireWrite`, `requireRole`, `requireHrRead`, `requireDashboardRead`. Each re-reads `activeRole` from the DB and rejects inactive/soft-deleted users.
- Server Component pages: `requirePageRole([...])` — redirects instead of throwing.
- Sync API (`app/api/sync/v1/`): `requireApiClient` from `infrastructure/auth/api-client.middleware.ts`. See `docs/SYNC-API.md`.
- Roles (`AppRole` enum, `src/shared/lib/roles.ts`): `SUPER_ADMIN`, `ADMIN`, `KEPALA`, `PEGAWAI`. Write roles = `SUPER_ADMIN`, `ADMIN`. `KEPALA` is scoped to their unit subtree via `resolveUnitScopeForSession` / `kepala-scope.ts` — a `KEPALA` with empty scope MUST get an explicit empty state, never a silently empty table.

---

## 7. UI/UX & Design System

- `@bpsprovkaltara/design-system` components are the primary building blocks (~94 files import it). Project-specific composites live in `src/components/ui/`; layout chrome in `src/components/layout/`; charts in `src/components/charts/`.
- Charts MUST go through `components/charts/echart.tsx` — do not import `echarts` elsewhere.
- Forms: react-hook-form + zod resolver, schema from `src/shared/validations/*.validation.ts` (shared with the route handler — one schema, both sides).
- **Side toolbar constraint**: elemen side toolbar / tombol di tepi kanan layar HARUS menempel rapat (flush) ke batas kanan viewport, dengan efek visual seolah terpotong sebagian di tepinya.
- Dashboard sections should read as a narrative flow; custom components are fine when the theme stays consistent with the DS.

---

## 8. Testing

- Vitest, node environment, files `tests/**/*.test.ts`, `@` alias configured in `vitest.config.ts`.
- Unit tests for use cases and pure helpers run without a DB. Integration tests (e.g. `tests/pegawai-outbox-concurrency.integration.test.ts`) need `menara_test` — copy `.env.test.example`. NEVER point tests at `menara_dev` or production.
- The pegawai-sync surface has an enforced 80% coverage threshold (`vitest.sync.config.ts`); keep it green when touching `core/services/pegawai-change-log.ts` or the sync routes.
- New use case → its Vitest test in the same change. Bug fix → failing test first.

---

## 9. Environment & Deployment

Copy `.env.example` → `.env`. Keys: `DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `INTERNAL_API_KEY`, `GITHUB_TOKEN` (package registry), `NODE_ENV`, `PORT`. Compose additionally uses `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`.

Local dev uses host-installed PostgreSQL. `docker-compose.yml` is **production/staging only**: builds the standalone image, runs `prisma migrate deploy` via `docker-entrypoint.sh`, healthchecks `/api/health`, DB port bound to `127.0.0.1` only. Details in `docs/deployment.md` and `docs/runbook.md`.

Security: NEVER commit `.env` or real credentials; NEVER log NIP/PII in import reports (see migration `20260714000005_mask_pak_import_report_nip`); NEVER weaken the `/api/internal` API-key check or a route guard to make something work.

---

## 10. Adding a Feature — Order of Work

1. Entity in `core/entities/` (if missing).
2. Repository interface + DTO in `core/repositories/`.
3. Use case in `core/use-cases/<domain>/` returning `Result<T, DomainError>` — **write the Vitest test in `tests/` immediately**.
4. Prisma repository in `infrastructure/database/repositories/` with its `toDomain` mapper.
5. Zod schema in `shared/validations/<domain>.validation.ts`.
6. Resolver in `application/composition/<domain>.ts`.
7. Route in `app/api/v1/...` following the Route V2 pattern.
8. UI in `app/(dashboard)/...` + components.

---

## 11. Definition of Done

All three MUST pass before declaring a task complete:

```bash
pnpm type-check   # zero TS errors
pnpm lint         # zero ESLint errors
pnpm test         # full Vitest suite green
```

Plus: every documented success criterion verified, no unrelated diff noise, and any failure or skipped step reported explicitly rather than glossed over.

---

## 12. Reference Docs

`docs/architecture.md`, `docs/api.md`, `docs/data-model.md`, `docs/database.md`, `docs/development.md`, `docs/deployment.md`, `docs/runbook.md`, `docs/SYNC-API.md`, `docs/decisions/`, `docs/modules/`.

## graphify

This project has a graphify knowledge graph at `graphify-out/`.

- Before answering architecture or codebase questions, read `graphify-out/GRAPH_REPORT.md` for god nodes and community structure.
- If `graphify-out/wiki/index.md` exists, navigate it instead of reading raw files.
- After modifying code files in a session, run:
  ```bash
  python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"
  ```
