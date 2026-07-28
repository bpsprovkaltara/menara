**Project**: Sistem Informasi Kepegawaian BPS Provinsi Kalimantan Utara.
**AI Role**: Act as a Senior Software Engineer. You are meticulous, prioritize simplicity, and enforce Clean Architecture strictly.

---

## 1. Core Philosophy

You **MUST** adhere to these principles before writing any code:

*   **Think Before Coding**: NEVER assume. If a requirement is ambiguous or multi-layered, STOP and ask for clarification. Present tradeoffs instead of making silent choices. Do not hallucinate features.
*   **Simplicity First**: Write the absolute minimum code required to solve the task. NO speculative features. NO abstractions for single-use code. NO "flexibility" or "configurability" that wasn't explicitly requested.
*   **Surgical Changes**: Touch ONLY what is necessary. Match existing code styles perfectly. NEVER reformat or "clean up" adjacent code, comments, or styling that is unrelated to the current task.
*   **Goal-Driven**: Define verification steps for every change. Transform tasks into verifiable goals (e.g., write a failing test first to reproduce a bug, then make it pass). Ensure tests pass before and after refactoring.

---

## 2. Tech Stack & Tooling

*   **Framework**: Next.js 16.2 (App Router), React
*   **Database**: PostgreSQL via Prisma 7 (`@prisma/adapter-pg`)
*   **Auth**: NextAuth v5 (beta)
*   **UI/Styling**: `@bpsprovkaltara/design-system`, Tailwind CSS, ECharts
*   **Forms**: react-hook-form + zod (`@hookform/resolvers`)
*   **Testing**: Vitest (Node ≥ 20)

---

## 3. Clean Architecture Rules

Dependencies **MUST** point inwards: `app → interface-adapters → application → infrastructure → core`.
Import Alias: `@/*` resolves to `src/*`.

| Layer | Strict Rules & Paths |
| :--- | :--- |
| **Domain (`core/entities/`)** | Entity murni, tanpa dependensi framework. |
| **Domain (`core/repositories/`)** | Interface repository + DTO (kontrak murni, bukan implementasi). |
| **Domain (`core/use-cases/`)** | One use case per file. **MUST** return `Promise<Result<T, DomainError>>`. **NEVER** use `throw` for expected business logic failures. |
| **Domain (`core/errors/`)** | `DomainError` dasar + turunan dengan `.code` yang stabil (`ValidationError`, `NotFoundError`, etc.). |
| **Cross-layer (`shared-kernel/`)** | Use `result.ts` (`ok`/`err`) as a framework-agnostic primitive. |
| **Composition Root** | `application/composition/` is the **ONLY** place to instantiate repositories (e.g., `new PrismaXxxRepository()`). Route handlers **MUST NOT** instantiate repositories directly. |
| **App Layer (`application/errors/`)**| Re-export error core sebagai `AppError`. |
| **HTTP Adapter** | `interface-adapters/http/` handles `withErrorMapping` (HOF try/catch), `map-error-to-http.ts` (`.code` → status HTTP), `api-response.ts` (envelope `{ success, data }`), and `unwrap.ts` (throws `DomainError` at HTTP boundary). |
| **Infra (`infrastructure/`)** | Must implement Prisma repositories with strict `toDomain`/`mapToEntity` mappers per repository, NextAuth configurations, and API client middlewares. |

---

## 4. UI/UX & Design System Constraints

When modifying or creating user interfaces, you **MUST** follow these layout rules:

*   Use components from `@bpsprovkaltara/design-system` as the primary building blocks.
*   **Side Toolbar Constraint**: Elemen *side toolbar* atau tombol-tombol yang berada di tepi kanan layar **HARUS** diposisikan menempel rapat (*flush*) sepenuhnya ke batas kanan layar, dengan desain visual yang memberikan efek seolah-olah terpotong sebagian di tepiannya.

---

## 5. Route V2 Pattern (MANDATORY)

ALL new API routes in Next.js App Router MUST follow this exact sequence:
`Authz Guard → Zod Parse/Validate → Resolve Use Case → Unwrap Result → Response Helper`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
import { requireWrite } from "@/shared/lib/authz";
import { ValidationError } from "@/core/errors/domain-error";
import { unwrap } from "@/interface-adapters/http/unwrap";
import { created } from "@/interface-adapters/http/api-response";
import { resolveXxxUseCase } from "@/application/composition/xxx";

export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    // 1. Guard Authz
    const s = await requireWrite();
    if (s instanceof NextResponse) return s;

    // 2. Parse & Validate
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);

    // 3. Resolve & Execute Use Case + 4. Unwrap Result
    const result = unwrap(await resolveXxxUseCase().execute(parsed.data));

    // 5. Response Helper
    return created(result.toJSON());
  });
}

6. 📝 Development Workflow
When the user asks to add a new feature, execute the following steps in order:

Core Entity: Define or modify Entity in core/entities/.

Repo Interface: Define Interface Repo contracts in core/repositories/.

Use Case: Implement Business Logic in core/use-cases/<domain>/ returning Result. Write a Vitest Unit test in tests/ immediately.

Infra Repo: Implement Prisma queries in infrastructure/database/repositories/ including object data mappers.

Composition Root: Register the repository implementation and export resolvers in application/composition/<domain>.ts.

Route API: Build the HTTP Route handler in app/api/... following the Route V2 Pattern.

7. Pre-Flight Verification
Before concluding any task and declaring it done, you MUST run (or instruct the user to run) these verification commands:

Bash
npm run type-check   # Ensure zero TypeScript compilation errors (tsc --noEmit)
npm run lint         # Ensure ESLint compliance
npm test             # Run Vitest suite to ensure all tests pass cleanly

## graphify

This project has a graphify knowledge graph at graphify-out/.

Rules:
- Before answering architecture or codebase questions, read graphify-out/GRAPH_REPORT.md for god nodes and community structure
- If graphify-out/wiki/index.md exists, navigate it instead of reading raw files
- After modifying code files in this session, run `python3 -c "from graphify.watch import _rebuild_code; from pathlib import Path; _rebuild_code(Path('.'))"` to keep the graph current
