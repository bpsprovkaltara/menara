# Agent guide — Menara

## Project identity

Menara manages employee, organizational, staffing and PAK records and provides a read-only employee synchronization contract. It uses Next.js, TypeScript, Prisma and PostgreSQL; see [architecture](docs/architecture.md).

## Stack

See [architecture](docs/architecture.md) and the package manifest for actual versions.

## Commands

See `package.json`, [development](docs/development.md), and [testing](docs/testing.md) for scripts and prerequisites. Common checks are `bun run check`, `bun run test:coverage`, and `bun run test:integration`; use the isolated test database described in testing. Only perform migrations, destructive database commands, commits or pushes when explicitly requested.

## Source of truth

User instructions and nearest scoped instructions come first, followed by executable source, tests, Prisma schema/migrations, configuration, and documented decisions. Preserve other agents' changes. Do not infer contracts from old docs when source disagrees.

## Structure / Layers

See [architecture](docs/architecture.md). Dependency flows inward; core has no Next.js, Prisma or infrastructure imports. Keep domain logic in use cases and authorization policies, and resolve dependencies through application composition.

## Invariants and flows

- `src/proxy.ts` only redirects page visits while SSO is on; it is not authorization and does not see API requests. It must sit beside `src/app`, or Next.js silently ignores it. Every route and Server Function enforces actor and object permissions. New API routes use guard → parse/validate → use case → unwrap → response helpers. Typed guards throw; use `withErrorMapping` and `ok`/`created`/`noContent` rather than importing `NextResponse` in routes. `requirePageRole()` redirects and must not replace HTTP guard semantics.
- Roles are `SUPER_ADMIN`, `ADMIN`, `KEPALA`, and `PEGAWAI`. Guards reload active role and reject inactive/deleted users. `KEPALA` is not a general write role. Scoped KEPALA access uses `requireScoped` or `requireScopedPage`: `[]` means a valid empty scope, never unrestricted access; `null` is unrestricted only for allowed non-KEPALA roles. Check both actor and object scope for recommendations and promotion proposals.
- `unit_kerja.kepala_id` changes only through audited `TetapkanKepalaUnit`; the candidate must be active, registered in the unit and hold `UnitKerja.jabatanKepalaId`. Drift is a warning, not automatic revocation. See ADR 0014.
- Menara owns employee facts. Sync API keys are per-client, stored hashed, scoped `pegawai:read`. Preserve the first `snapshotCursor` across snapshot pages; changes use monotonic cursors and contain full state, not diffs. Consumers commit their idempotent upserts before advancing `nextCursor`; ahead-of-high-water cursors fail validation.
- Employee changes and `PegawaiChangeLog` are written in the same database transaction with the advisory transaction lock, preserving cursor/commit order. Soft deletes produce tombstones; consumers retain historical relations. Do not log sync payloads or credentials; internal and PII fields require explicit contract and threat review.
- Kinara owns team records. Only `SinkronkanTim` and `PrismaKinaraTimSyncStore` write Menara's team read copies; never log its payload, raw cursor or API key. Service ticket access depends on `petugas_layanan`, not team membership. See ADR 0018.
- ABK and PAK imports accept `.xls`/`.xlsx` up to 20 MB in Node, for `SUPER_ADMIN`/`ADMIN`, with preview before apply and a rebuilt plan. Blockers prevent apply. ABK matching is exact or approved override, and apply is atomic. PAK batch identity is file SHA-256, duplicate applied batches return `alreadyApplied`, and reference, anchor, audit and status writes are atomic. Mask NIP/PII in reports and preview.
- `Jabatan` and normalized `JabatanAlias` are canonical role names; resolve unknown names via the catalog, never create them implicitly during imports. `FormasiJabatan` reads role details through `jabatan`; `Pegawai.jabatanId` is nullable. `UnitKerja.jabatanKepalaId` identifies the official head position. Bagian/Subbagian Umum is not a unit row; its head uses `jabatanKabagUmumId` and remains assigned to the satker. `src/shared/utils/jabatan.ts` owns normalization and derivation; do not infer placement from free text. See ADR 0010.
- BPS registry UI copies must be changed in the design-system repo and synchronized here with `bunx shadcn@4.22.1 add @bps/<item> --overwrite`. Put app-specific components outside vendored `ui/`. Use `src/presentation/lib/ds-link.tsx` navigation adapters, `ConfirmDialog` for destructive confirmation, `SectionTabs` for sibling routes, and the chart wrapper in `src/presentation/components/charts/echart.tsx`. Use shared Zod schemas for matching form and route contracts; preserve semantic HTML, labels, keyboard focus, contrast, loading/empty/error, responsive and reduced-motion states; filter scoped data server-side before passing to clients.

## Security

Never commit, print or log secrets or `.env`. Parameterize SQL and enforce authentication, actor/object scope and soft-delete rules. Keep upload validation, masking, API-key scope and guards intact. Return no stack, SQL, credentials or PII in public errors. Use only localhost isolated test databases named `menara_<slug>_test` as guarded by `tests/helpers/menara-test-db.ts`; never use production or shared development databases. Report vulnerabilities privately without sensitive data in public issues.

## How to work

Inspect source, relevant callers and tests first; preserve other work. Reproduce bugs before fixing and validate boundaries. Follow existing architecture and current installed framework docs. Keep changes focused, use an independent review where available, and report checks skipped or blocked.

Follow the workspace rules in `../../WORKFLOW.md` when available. For linked worktrees, resolve the workspace from the main checkout using `git rev-parse --path-format=absolute --git-common-dir`. A standalone clone needs only this repository.

## Verification

| Change | Minimum check |
|---|---|
| Documentation | Check changed paths, links, headings and commands; `git diff --check` |
| Domain, routes or auth | Relevant unit/route/authorization tests and `bun run check` |
| Schema or repository | Mapping/integrity tests, generated client where needed, reviewed migration and isolated `bun run test:integration` |
| Sync, ABK or PAK | Contract and boundary tests, atomicity and idempotency tests; sync changes run `bun run test:coverage` |
| UI or cross-feature | Relevant tests and `bun run check`; role/navigation changes need headless `bun run test:e2e` |

See [testing](docs/testing.md) for the measured global floor, dedicated 80% sync gate, and test database. New/changed code targets 80%; do not claim an unmeasured global gate.

## Definition of Done

Requirements are satisfied with focused changes; auth, scope, transactions, sensitive data and contracts remain correct; relevant tests pass or skips are explained; documentation tracks changed contracts; the reviewed diff has no secrets, unrelated edits or whitespace errors.

## References

`README.md`, `PRODUCT.md`, `DESIGN.md`, `docs/architecture.md`, `docs/api.md`, `docs/sync-api.md`, `docs/database.md`, `docs/development.md`, `docs/testing.md`, `docs/ci-runners.md`, `docs/operations.md`, `docs/glossary.md`, `docs/fondasi-kepegawaian.md`, `docs/layanan-kepegawaian.md`, `docs/modules/`, `docs/adr/`, `docs/agents/`.

<!-- SKILL-ROUTING:START -->
## Skills

| Skill | When to use |
|---|---|
| `verify-menara` | Verify user-facing flows with an isolated database and headless browser, using the skill's feature map. |

<!-- SKILL-ROUTING:END -->
