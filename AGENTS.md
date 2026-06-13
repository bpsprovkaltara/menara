<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Arsitektur (seragam dengan Kinara & Suaraku)

Clean Architecture, dependensi mengarah ke dalam: `app → interface-adapters → application → infrastructure → core`. Alias import `@/*` → `src/*`.

- **`core/`** — domain murni: `entities/`, `repositories/` (interface + DTO), `use-cases/<domain>/`, `errors/domain-error.ts` (`DomainError` + `ValidationError`/`AuthorizationError`/`NotFoundError`/`ConflictError`, masing-masing membawa `.code` stabil). Use case mengembalikan `Promise<Result<T, DomainError>>`; jangan `throw` untuk kegagalan bisnis terduga.
- **`shared-kernel/`** — primitive lintas layer yang tetap bebas framework, termasuk `result.ts` (`Result`/`ok`/`err`).
- **`application/composition/<domain>.ts`** — **composition root**: satu-satunya tempat `new PrismaXxxRepository()`. Mengekspor resolver `resolveXxxUseCase()`. Route tidak boleh meng-instansiasi repo langsung.
- **`application/errors/`** — re-export error core sebagai `AppError`.
- **`interface-adapters/http/`** — `withErrorMapping(handler)` (HOF try/catch), `map-error-to-http.ts` (`.code` → status HTTP), `api-response.ts` (`ok`/`created`/`noContent`, envelope `{ success: true, data, ...meta }`), `unwrap.ts` (membuka `Result` dan melempar `DomainError` di boundary HTTP).
- **`infrastructure/`** — implementasi repo Prisma (`toDomain`/`mapToEntity` per repo), NextAuth, middleware API client.

## Pola route V2 (wajib untuk route baru)

```ts
export async function POST(req: NextRequest) {
  return withErrorMapping(async () => {
    const s = await requireWrite();                 // guard authz (shared/lib/authz)
    if (s instanceof NextResponse) return s;
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) throw new ValidationError("Validation failed", parsed.error.issues);
    const result = unwrap(await resolveXxxUseCase().execute(parsed.data));
    return created(result.toJSON());
  });
}
```

Verifikasi: `npm run type-check`, `npm run lint`, `npm test` (vitest, butuh Node ≥ 20).
