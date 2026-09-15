# Architecture

## System context

Menara is the HR administration backend for BPS Kalimantan Utara. It sits alongside **Kinara** (the employee self-service app) and a shared **PostgreSQL** database.

```mermaid
C4Context
    title System context — Menara HR

    Person(admin, "HR Admin", "Manages employee data, org structure, and documents")
    Person(pegawai, "Pegawai", "Views own profile and submits requests via Kinara")

    System(menara, "Menara HR", "Next.js backend — admin dashboard and REST API for HR data management")
    System(kinara, "Kinara", "Employee-facing app — self-service portal")
    SystemDb(postgres, "PostgreSQL", "Shared database for HR data")

    Rel(admin, menara, "Uses", "Browser / HTTPS")
    Rel(pegawai, kinara, "Uses", "Browser / Mobile")
    Rel(kinara, menara, "Calls internal API", "HTTPS + X-Internal-Api-Key")
    Rel(menara, postgres, "Reads/writes", "TCP/5432")
```

## Container diagram

```mermaid
C4Container
    title Container diagram — Menara HR

    Person(admin, "HR Admin")

    Container_Boundary(menara, "Menara HR (Next.js 16)") {
        Component(dashboard, "Dashboard UI", "React Server Components", "Admin interface with stats and navigation")
        Component(authPages, "Auth pages", "React Client Components", "Login form with credentials")
        Component(v1Api, "V1 REST API", "Next.js Route Handlers", "CRUD endpoints for pegawai, unit-kerja, riwayat-jabatan, dokumen")
        Component(internalApi, "Internal API", "Next.js Route Handlers", "Service-to-service endpoints for Kinara")
        Component(proxy, "Coarse Gate (proxy.ts)", "Next.js Proxy", "Session + API key validation for guarded path patterns")
        Component(core, "Core Domain", "TypeScript", "Entities, repositories, use cases")
        Component(infra, "Infrastructure", "Prisma + NextAuth", "Database access and auth adapters")
    }

    SystemDb(postgres, "PostgreSQL")
    System_Ext(kinara, "Kinara App")

    Rel(admin, dashboard, "Views", "HTTPS")
    Rel(admin, authPages, "Authenticates", "HTTPS")
    Rel(admin, v1Api, "Calls", "HTTPS + JWT session")
    Rel(kinara, internalApi, "Calls", "HTTPS + API key")
    Rel(proxy, v1Api, "Guards")
    Rel(proxy, internalApi, "Guards")
    Rel(v1Api, core, "Uses")
    Rel(internalApi, core, "Uses")
    Rel(core, infra, "Depends on (via interfaces)")
    Rel(infra, postgres, "Queries", "Prisma + pg adapter")
```

## Layered architecture

The codebase follows Clean Architecture with strict dependency rules:

```mermaid
graph TB
    subgraph "App Layer (src/app)"
        routes["API Route Handlers"]
        pages["Pages & Layouts"]
        proxy["proxy.ts (coarse gate)"]
    end

    subgraph "Delivery components (src/presentation)"
        ui["Composite UI / charts / layout"]
    end

    subgraph "Composition root (src/application/composition)"
        resolvers["resolveXxxUseCase()"]
    end

    subgraph "Infrastructure Layer (src/infrastructure)"
        prismaRepos["Prisma Repositories"]
        authConfig["NextAuth Config"]
        prismaClient["Prisma Client"]
    end

    subgraph "Core Layer (src/core)"
        useCases["Use Cases"]
        entities["Domain Entities"]
        repoInterfaces["Repository Interfaces"]
    end

    subgraph "Shared (src/shared)"
        validations["Zod Validations"]
        utils["Utilities"]
        constants["Constants"]
    end

    subgraph "Shared Kernel (src/shared-kernel)"
        result["Result<T, DomainError>"]
    end

    routes --> resolvers
    routes --> validations
    routes --> result
    routes --> authConfig
    pages --> resolvers
    pages --> ui
    proxy --> authConfig

    resolvers --> useCases
    resolvers --> prismaRepos

    prismaRepos --> repoInterfaces
    prismaRepos --> entities
    prismaRepos --> prismaClient

    useCases --> repoInterfaces
    useCases --> entities
    useCases --> result

    style entities fill:#e1f5fe
    style repoInterfaces fill:#e1f5fe
    style useCases fill:#e1f5fe
```

**Dependency rule**: arrows point inward. `core` never imports from `infrastructure` or `app`. Repository interfaces (ports) live in `core`; implementations (adapters) live in `infrastructure`.

## Composition root, resolvers & error mapping

Route handlers, pages, and server actions never instantiate repositories directly. Wiring lives in **`src/application/composition/<domain>.ts`** (the composition root), which exports `resolveXxxUseCase()` factory functions ("resolvers") that construct use cases with their Prisma repository implementations. This mirrors the pattern used in Kinara and Suaraku.

Errors are typed and mapped centrally:

- **`src/core/errors/domain-error.ts`** — `DomainError` hierarchy with a stable `.code`: `ValidationError` (400), `AuthorizationError` (403), `NotFoundError` (404), `ConflictError` (409).
- **`src/shared-kernel/result.ts`** — framework-free `Result<T, DomainError>` primitives. Use cases return `Promise<Result<T, DomainError>>` and do not throw for expected business failures.
- **`src/application/errors/`** — re-exports the core errors as `AppError` for the application layer.
- **`src/interface-adapters/http/`** — `withErrorMapping(handler)` wraps every route handler in try/catch and delegates to `mapErrorToHttp()` (`.code` → HTTP status); `unwrap.ts` opens use-case `Result` values and throws `DomainError` at the HTTP boundary; `api-response.ts` provides `ok(data, meta?)` / `created(data)` / `noContent()` success helpers (`{ success: true, data, ...meta }`).

A V2 route handler therefore reduces to: `withErrorMapping` → auth guard → Zod parse (throw `ValidationError` on failure) → `unwrap(await resolveXxxUseCase().execute(...))` → `ok`/`created`.

## Request flow

A typical authenticated API request follows this sequence:

```mermaid
sequenceDiagram
    participant Client
    participant Proxy as proxy.ts
    participant Route as Route Handler
    participant Validation as Zod Schema
    participant UseCase as Use Case
    Participant Repo as Prisma Repository
    participant DB as PostgreSQL

    Client->>Proxy: HTTP request
    Proxy->>Proxy: Check auth (session or API key)
    alt Unauthorized
        Proxy-->>Client: 401 Unauthorized
    end
    Proxy->>Route: Forward request

    Route->>Route: Verify session (belt-and-suspenders)
    Route->>Validation: Parse & validate input
    alt Invalid input
        Route-->>Client: 400 Validation failed
    end
    Route->>UseCase: Execute(validated input)
    UseCase->>Repo: Repository method
    Repo->>DB: Prisma query
    DB-->>Repo: Result
    Repo-->>UseCase: Domain entity
    UseCase-->>Route: Result<Domain entity, DomainError>
    Route->>Route: unwrap Result
    Route-->>Client: JSON response
```

## Design decisions

### Why Clean Architecture?

The HR domain has complex business rules (role hierarchies, organizational units, position history tracking) that benefit from isolation from framework concerns. Separating entities and use cases from Prisma makes them testable without database setup.

### Why NextAuth v5 with credentials?

BPS operates in a government environment where SSO/OAuth integration may not be available. Credentials auth with bcrypt provides a self-contained solution. The JWT strategy avoids additional database session tables.

### Why `@prisma/adapter-pg` instead of default Prisma driver?

The `pg` adapter gives direct PostgreSQL connection control, useful for environments where Prisma's binary engine is problematic (e.g., some container runtimes).

### Why service-to-service API key auth?

Kinara and Menara are sibling services. A shared API key is simpler than full OAuth2 client credentials for internal calls. The key is validated in the coarse gate (proxy), keeping route handlers clean.

### Why immutable domain entities?

Entities use private constructors and return new instances on `update()` / `softDelete()`. This makes state changes explicit and prevents accidental mutation — critical for auditability in an HR system.

### Why Indonesian domain terms?

The BPS domain vocabulary is inherently Indonesian (pegawai, unit kerja, jabatan, golongan). Translating these into English would lose semantic precision and create mapping confusion between code and official documents.

## Kontrak lint yang ditegakkan

Pagar berikut ditegakkan `eslint.legacy-allowlist.mjs` (aturan
`no-restricted-imports` + counter) — pelanggaran layer gagal `pnpm lint`,
bukan sekadar ditertawakan review.

**Status tegakan (September 2026):**

- `APP_LAYER_ALLOWLIST` **kosong** (`APP_LAYER_MAX = 0`): seluruh `src/app`
  non-API bebas impor `@/infrastructure/database/prisma/client`. Page dan
  server action mengakses data **hanya** lewat resolver
  `resolveXxxUseCase()` dari composition root.
- `CORE_LAYER_ALLOWLIST` kosong: `src/core/` bebas impor infrastruktur.
- `SIZE_ALLOWLIST` masih memuat 2 file (page detail pegawai 700+ baris dan
  pipeline impor SKP) sebagai pengecualian `max-lines` — bukan pengecualian
  layer.

Kunci aturan gate:

1. **Delivery dilarang mengimpor Prisma** kecuali path di
   `APP_LAYER_ALLOWLIST` (kini nol). Route API v1 sync dan pipeline impor
   adalah pengecualian **bernama**, bukan preseden — jangan menambah entri
   baru tanpa ADR.
2. **Core dilarang mengimpor infrastruktur/Next/React**.
3. `APP_LAYER_MAX`/`CORE_LAYER_MAX` harus sama dengan panjang list — menambah
   entri tanpa menaikkan max (atau sebaliknya) gagal lint.

Saat menghapus entri, **edit list secara scoped** — entri `SIZE_ALLOWLIST`
pernah ikut terhapus oleh filter prefix dan menutupi error `max-lines`.

### Alur baku

Route HTTP (V2):

```
proxy.ts → route handler → withErrorMapping
  → requireSession/requireWrite/requireRole (typed error, lempar — bukan return response)
  → schema.safeParse(...) → throw ValidationError
  → unwrap(await resolveXxxUseCase().execute(input))
  → ok(data, meta?) / created / noContent
```

Page / Server Action:

```
requirePageRole / requireRole → (scope KEPALA: resolveUnitScopeForSession)
  → resolveXxxUseCase().execute(...) → unwrap
  → revalidatePath / redirect (untuk action)
```

Page tidak membangun repository, tidak mengimpor `NextResponse`, dan tidak
menyusun `where` Prisma. Query gabungan multi-tabel milik satu layar dibungkus
satu use case page-data (`GetX...PageData`) supaya scope union dan filter
terjadi di core, bukan di page.

### Pengecualian menara (relatif terhadap kerangka Kinara/Suaraku)

1. **Pipeline impor ABK/PAK** (`src/app/api/v1/import/*/_service.ts`) dan
   **route sync** (`src/app/api/sync/v1/`) mengorkestrasi Prisma langsung —
   orkestrasi khusus yang sudah ada, bukan pola umum; jangan ditiru untuk
   route CRUD.
2. **Transactional outbox** `src/core/services/pegawai-change-log.ts`:
   mutasi pegawai + changelog wajib satu transaksi dengan advisory lock.
3. **Proxy, bukan middleware**: coarse gate di `proxy.ts` dengan matcher
   `/dashboard/:path*`, `/api/v1/:path*`, `/api/internal/:path*`;
   authorization per-route tetap wajib, termasuk object-level scope.
4. **Client Prisma digenerate** ke `src/generated/prisma`, diimpor sebagai
   `@/generated/prisma/client` (adapter `@prisma/adapter-pg`).
5. **`src/presentation/components/`** (bukan `src/components/`) memuat
   composite UI lokal: `ui/`, `layout/`, `charts/` (wrapper ECharts),
   `forms/`, `import/`.
6. PII: entity `Pegawai` membawa data pribadi; jangan membawanya mentah ke
   Client Component — gunakan port opsi/page query yang memilih kolom.
