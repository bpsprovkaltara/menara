# Plan 003: Stop `/api/internal/pegawai` from leaking full PII under the sync-scoped API key, and fix the legacy key comparison

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/improve-2026-08-26/README.md`.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- src/app/api/internal/pegawai/route.ts src/app/api/sync/v1/pegawai/snapshot/route.ts src/infrastructure/auth/api-client.middleware.ts src/infrastructure/auth/internal-api.middleware.ts src/core/entities/Pegawai.ts`
> If any of these files changed since this plan was written, compare the
> "Current state" excerpts below against the live code before proceeding; on
> a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: M
- **Risk**: MED
- **Depends on**: none
- **Category**: security
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

This system's sync API (`/api/sync/v1/pegawai/{snapshot,changes}`) is
deliberately designed to withhold `agama`, `tanggalLahir`, `alamatAsal`,
`role`, and `kinaraUserId` from any consumer — this is documented product
policy (see `PRODUCT.md`'s "Capabilities and Constraints": "PII: alamat,
tanggal lahir, agama tidak diekspos") and is enforced by a dedicated
minimized payload builder for the sync routes.

`/api/internal/pegawai/route.ts` is gated by `requireApiClient(req,
"pegawai:read")` — **the exact same scope string** used to gate the
minimized sync routes — but instead of the minimized payload, it returns
`pegawai.toJSON()` (verified: `Pegawai.toJSON()` returns the full
`PegawaiProps`, including `agama`, `tanggalLahir`, `alamatAsal`, `role`,
`kinaraUserId` — confirmed directly in `src/core/entities/Pegawai.ts`). Any
API client an admin provisions believing `pegawai:read` means "the
minimized sync feed" can instead call this route and receive full PII for
every employee, including religion and birthdate. This silently defeats the
system's own documented data-minimization design — it is not a theoretical
risk, it's the same authorization scope string doing two different things.

Separately (smaller, but touches the same file's auth surface): the legacy
`X-Internal-Api-Key` header path compares the key with plain `!==` instead of
a constant-time comparison, which is a timing side-channel on a shared static
secret. It's marked "deprecated, akan dihapus" in a comment on the route
already — fix the comparison now since the route is still live, and note
removal is tracked separately (not this plan's job to remove it).

## Current state

- `src/app/api/internal/pegawai/route.ts` (full file, 63 lines):
  ```ts
  import { NextRequest } from "next/server";
  import {
    resolveGetPegawaiUseCase,
    resolveListPegawaiUseCase,
  } from "@/application/composition/pegawai";
  import { ValidationError } from "@/application/errors/ValidationError";
  import { withErrorMapping } from "@/interface-adapters/http/with-error-mapping";
  import { ok } from "@/interface-adapters/http/api-response";
  import { requireApiClient } from "@/infrastructure/auth/api-client.middleware";
  import { validateInternalApiKey } from "@/infrastructure/auth/internal-api.middleware";
  import { unwrap } from "@/interface-adapters/http/unwrap";

  export async function GET(req: NextRequest) {
    return withErrorMapping(async () => {
      if (req.headers.get("Authorization")) {
        await requireApiClient(req, "pegawai:read");
      } else {
        const legacyError = validateInternalApiKey(req);
        if (legacyError) return legacyError;
      }

      const { searchParams } = req.nextUrl;
      const nip = searchParams.get("nip");
      const idsParam = searchParams.get("ids");

      if (nip) {
        const useCase = resolveGetPegawaiUseCase();
        const pegawai = unwrap(await useCase.executeByNip(nip));
        return ok(pegawai.toJSON());               // <-- full PII, line 43
      }

      if (idsParam) {
        const ids = idsParam.split(",").map((id) => id.trim()).filter(Boolean);
        if (ids.length === 0) throw new ValidationError("Parameter ids kosong");
        const useCase = resolveListPegawaiUseCase();
        const data = unwrap(await useCase.executeByIds(ids));
        return ok(data.map((p) => p.toJSON()), { total: data.length }); // <-- full PII, line 58
      }

      throw new ValidationError("Berikan query parameter: nip atau ids");
    });
  }
  ```
- `src/infrastructure/auth/api-client.middleware.ts:29` — `requireApiClient(req, "pegawai:read")` is the exact same call used by `src/app/api/sync/v1/pegawai/snapshot/route.ts:24`.
- `src/core/entities/Pegawai.ts:161` — `toJSON(): PegawaiProps` returns every field, including `role` (line 28), `tanggalLahir` (line 32), `agama` (line 34), `alamatAsal` (line 35), `kinaraUserId` (line 58 getter).
- `src/infrastructure/auth/internal-api.middleware.ts` (full file):
  ```ts
  import { NextRequest, NextResponse } from "next/server";

  export function validateInternalApiKey(req: NextRequest): NextResponse | null {
    const apiKey = req.headers.get("X-Internal-Api-Key");

    if (!process.env.INTERNAL_API_KEY) {
      console.error("INTERNAL_API_KEY environment variable is not set");
      return NextResponse.json(
        { error: "Internal API key not configured" },
        { status: 500 }
      );
    }

    if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {   // <-- timing-unsafe compare
      return NextResponse.json(
        { error: "Unauthorized: invalid or missing API key" },
        { status: 401 }
      );
    }

    return null;
  }
  ```
- The sync route's minimized payload builder exists already — check
  `src/core/services/pegawai-change-log.ts` for the function that builds the
  minimized sync shape (referenced in the audit as `buildPegawaiSyncPayload`
  or similar; **read this file yourself before Step 1** to get its exact
  name and shape — it is the pattern to reuse, not reinvent).
- `src/core/repositories/IApiClientRepository.ts` (or wherever `ApiClient`
  scopes are defined/validated) — **read this before Step 1** to understand
  how scope strings are stored/checked, since this plan introduces a new
  scope string and existing provisioned clients need to be considered (see
  STOP conditions).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm type-check` | exit 0 |
| Tests | `pnpm test` | all pass, including new tests from this plan |
| Lint | `pnpm lint` | exit 0 |

## Scope

**In scope** (the only files you should modify):
- `src/app/api/internal/pegawai/route.ts`
- `src/infrastructure/auth/internal-api.middleware.ts`
- A new test file, e.g. `tests/internal-pegawai-route.test.ts`
- Possibly `src/core/repositories/IApiClientRepository.ts` or wherever scope
  constants are enumerated, ONLY if introducing the new scope name requires
  it (read that file first — see "Current state")

**Out of scope** (do NOT touch, even though they look related):
- `src/app/api/sync/v1/pegawai/{snapshot,changes}/route.ts` — these are
  already correct (minimized payload); do not change their behavior.
- `src/core/entities/Pegawai.ts` / `toJSON()` — do not strip fields from the
  entity itself; the entity legitimately needs full fields for other
  internal callers (e.g. admin CRUD routes gated by session role, not API
  client scope). The fix belongs at this route's response-shaping, not the
  entity.
- Removing the legacy `X-Internal-Api-Key` path entirely — it's marked
  deprecated but still in active use by some caller; only fix its
  comparison safety, don't remove it (that's a separate, larger change
  requiring coordination with whatever still calls it).

## Git workflow

- Branch: `advisor/003-harden-internal-pegawai-endpoint`
- Commit message style: conventional commits (e.g. `fix(security): scope /api/internal/pegawai to minimized payload, use timing-safe key compare`)
- Do NOT push or open a PR unless the operator instructed it.

## Steps

### Step 1: Read the sync minimized-payload pattern before touching anything

Open `src/core/services/pegawai-change-log.ts` and find the function that
builds the minimized payload for the sync routes (it deliberately omits
`role`, `kinaraUserId`, `agama`, `tanggalLahir`, `alamatAsal`, and restricts
`nomorHp`). Note its exact name and return shape — you will reuse it, not
reimplement PII-stripping logic a second time.

**Verify**: You can name the function and its file:line, and confirm (by
reading it) which fields it omits.

### Step 2: Decide and apply the scope split

Two equally valid approaches — pick based on what you find in Step 1's
sibling file `IApiClientRepository`/wherever scopes are enumerated:

**Approach A (preferred if scopes are a free-form string array with no
central enum to update):** Change `/api/internal/pegawai/route.ts` to
return the minimized payload (from Step 1's function) instead of
`.toJSON()`, keeping the scope requirement as `"pegawai:read"` unchanged.
This makes `pegawai:read` consistently mean "minimized" everywhere, matching
what the sync routes already promise. Any legitimate internal consumer that
genuinely needs full PII would need a new, more privileged scope added
later (out of scope for this plan — note it in "Maintenance notes").

**Approach B (if you find evidence some current internal consumer of this
route genuinely needs full fields and Approach A would break it — check for
any code, docs, or comment referencing what currently calls this route):**
Introduce a new scope string, e.g. `"pegawai:read:full"`, require it instead
of `"pegawai:read"` in this route only, and leave the sync routes as they
are. This requires identifying which existing `ApiClient` rows (if any) hold
`pegawai:read` and were relying on this route for full data — since this
executor has no database access, this must be flagged to a human (see STOP
conditions) rather than silently re-scoping provisioned clients.

**Default to Approach A** unless you find concrete evidence in the codebase
(not speculation) that some caller needs the full shape. Apply it:

```diff
- return ok(pegawai.toJSON());
+ return ok(buildPegawaiSyncPayload(pegawai)); // use the actual function name from Step 1
```
(and the equivalent for the `ids` branch, mapping over the array)

**Verify**: `pnpm type-check` → exit 0 (confirms the minimized-payload
function's return type is compatible with `ok()`).

### Step 3: Fix the timing-unsafe key comparison

Edit `src/infrastructure/auth/internal-api.middleware.ts`:

```diff
+ import { timingSafeEqual } from "node:crypto";
  import { NextRequest, NextResponse } from "next/server";

  export function validateInternalApiKey(req: NextRequest): NextResponse | null {
    const apiKey = req.headers.get("X-Internal-Api-Key");

    if (!process.env.INTERNAL_API_KEY) {
      console.error("INTERNAL_API_KEY environment variable is not set");
      return NextResponse.json(
        { error: "Internal API key not configured" },
        { status: 500 }
      );
    }

-   if (!apiKey || apiKey !== process.env.INTERNAL_API_KEY) {
+   if (!apiKey || !safeCompare(apiKey, process.env.INTERNAL_API_KEY)) {
      return NextResponse.json(
        { error: "Unauthorized: invalid or missing API key" },
        { status: 401 }
      );
    }

    return null;
  }
+
+ function safeCompare(a: string, b: string): boolean {
+   const bufA = Buffer.from(a);
+   const bufB = Buffer.from(b);
+   // timingSafeEqual throws on mismatched lengths — compare lengths first,
+   // via a fixed-size buffer, to avoid a length-based timing signal too.
+   if (bufA.length !== bufB.length) return false;
+   return timingSafeEqual(bufA, bufB);
+ }
```

**Verify**: `pnpm type-check` → exit 0.

### Step 4: Write tests

Create `tests/internal-pegawai-route.test.ts`, following the mocking
pattern in `tests/unit-kerja-kepala-routes.test.ts` (mock
`@/application/composition/pegawai` and `@/infrastructure/auth/*`, import
the route's `GET`, invoke with a constructed `NextRequest`).

Cases to cover:
1. A request with a valid `Authorization: Bearer` + `pegawai:read` scope,
   fetching by `nip`, returns a payload that does NOT include `agama`,
   `tanggalLahir`, `alamatAsal`, `role`, or `kinaraUserId` (assert these keys
   are absent or `undefined` on the response body).
2. Same, fetching by `ids` (bulk) — same field-absence assertion on each
   item in the array.
3. Legacy `X-Internal-Api-Key` path: correct key → `200`; wrong key (same
   length, different content) → `401`; wrong key (different length) → `401`
   (confirms the length-mismatch branch doesn't throw).
4. Missing both auth methods → still rejected (existing behavior, regression
   guard).

**Verify**: `pnpm test -- internal-pegawai-route` → all new tests pass.

## Test plan

- New file: `tests/internal-pegawai-route.test.ts` — 4+ cases as listed in
  Step 4.
- Pattern to follow: `tests/unit-kerja-kepala-routes.test.ts` for the
  mocking/route-invocation style (`vi.hoisted`, `vi.mock`, construct
  `NextRequest`, call the exported `GET`).
- Verification: `pnpm test` → all pass, including the new file.

## Done criteria

Machine-checkable. ALL must hold:

- [ ] `pnpm type-check` exits 0
- [ ] `pnpm test` exits 0; `tests/internal-pegawai-route.test.ts` exists with
      the 4 cases above and all pass
- [ ] `pnpm lint` exits 0
- [ ] A response from `/api/internal/pegawai` (verified via the new test)
      does not contain `agama`, `tanggalLahir`, `alamatAsal`, `role`, or
      `kinaraUserId`
- [ ] `grep -n "apiKey !== process.env" src/infrastructure/auth/internal-api.middleware.ts` returns no matches (confirms the unsafe compare is gone)
- [ ] No files outside the in-scope list are modified (`git status`)
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- You find concrete evidence (code, docs, or an existing caller) that some
  current internal consumer genuinely needs the FULL pegawai record through
  this route via the `pegawai:read` scope — this means Approach A would
  break a real integration, and re-scoping requires a human decision about
  which `ApiClient` rows get which scope (this executor cannot query the
  database to check provisioned clients).
- The minimized-payload function from Step 1 doesn't exist where expected,
  or has a shape that can't represent what this route's callers actually
  need (e.g. it's snapshot-cursor-specific and not reusable standalone) —
  report the actual shape you found instead of forcing a fit.
- Any existing test in the suite starts failing because it asserted the old
  full-PII response shape from this route — do not "fix" that test by
  reverting to the old behavior; report it, since it may indicate a real
  consumer depends on the leak.

## Maintenance notes

- If a legitimate internal consumer later needs the full pegawai record
  (not just the minimized sync shape), the correct fix is a *new*,
  more-privileged scope (e.g. `pegawai:read:full`), provisioned explicitly
  and separately from `pegawai:read` — not reverting this fix.
- The legacy `X-Internal-Api-Key` header path is marked "deprecated, akan
  dihapus" in the route's own doc comment. This plan only hardened its
  comparison; actually removing it is a separate change requiring
  confirmation that nothing still calls it.
- Any future route added under `/api/internal/` should default to the
  minimized payload shape unless there's a specific, documented reason for
  full access — this incident is exactly what happens when a new route
  reuses an existing scope string without checking what that scope was
  designed to promise.
