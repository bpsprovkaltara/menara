<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Menara

Sistem informasi kepegawaian (ABK, kenaikan pangkat/PAK, mutasi, tugas belajar)

## Stack

- **Framework**: Next.js 16.2 (App Router), React
- **DB**: PostgreSQL via Prisma 7 (`@prisma/adapter-pg`)
- **Auth**: NextAuth v5 (beta)
- **UI**: `@bpsprovkaltara/design-system`, Tailwind, ECharts
- **Forms**: react-hook-form + zod (`@hookform/resolvers`)
- **Test**: Vitest, file `tests/**/*.test.ts`, butuh Node ≥ 20

## Arsitektur 

Clean Architecture. Dependensi mengarah ke dalam:

```
app → interface-adapters → application → infrastructure → core
```

Alias import `@/*` → `src/*`. Domain (`core/`) tidak boleh import dari `infrastructure/` atau `app/`.

| Layer | Path | Isi |
|---|---|---|
| Domain | `core/entities/` | Entity murni, tanpa dependensi framework |
| Domain | `core/repositories/` | Interface repo + DTO (kontrak, bukan implementasi) |
| Domain | `core/use-cases/<domain>/` | Satu use case per file. Mengembalikan `Promise<Result<T, DomainError>>` — **jangan `throw`** untuk kegagalan bisnis terduga |
| Domain | `core/errors/domain-error.ts` | `DomainError` dasar + `ValidationError` / `AuthorizationError` / `NotFoundError` / `ConflictError`, masing-masing membawa `.code` stabil |
| Cross-layer | `shared-kernel/result.ts` | `Result` / `ok` / `err` — primitive bebas framework |
| Composition root | `application/composition/<domain>.ts` | **Satu-satunya tempat** `new PrismaXxxRepository()`. Ekspor resolver `resolveXxxUseCase()`. Route **tidak boleh** meng-instansiasi repo langsung |
| App layer | `application/errors/` | Re-export error core sebagai `AppError` |
| HTTP adapter | `interface-adapters/http/` | `withErrorMapping(handler)` (HOF try/catch), `map-error-to-http.ts` (`.code` → status HTTP), `api-response.ts` (`ok`/`created`/`noContent`, envelope `{ success: true, data, ...meta }`), `unwrap.ts` (membuka `Result`, melempar `DomainError` di boundary HTTP) |
| Infra | `infrastructure/` | Implementasi repo Prisma (`toDomain`/`mapToEntity` per repo), NextAuth, middleware API client |

## Pola route V2 (wajib untuk route API baru)

```ts
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();                 // guard authz (src/shared/lib/authz.ts)
    if (s instanceof NextResponse) return s;
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);
    const result = unwrap(await resolveXxxUseCase().execute(parsed.data));
    return created(result.toJSON());
  });
}
```

Urutan tetap: guard authz → parse+validate → resolve use case → `unwrap` → response helper (`ok`/`created`/`noContent`).

## Menambah fitur baru — urutan kerja

1. Entity di `core/entities/` (kalau belum ada).
2. Interface repo di `core/repositories/`.
3. Use case di `core/use-cases/<domain>/`, return `Result<T, DomainError>`.
4. Implementasi repo Prisma di `infrastructure/database/repositories/`.
5. Resolver di `application/composition/<domain>.ts`.
6. Route di `app/api/...` mengikuti pola V2 di atas.

## Verifikasi sebelum selesai

```bash
npm run type-check   # tsc --noEmit
npm run lint         # eslint
npm test             # vitest run
```
