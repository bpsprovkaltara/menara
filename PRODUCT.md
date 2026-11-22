# Menara

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

| Technology | Locked version / source |
|---|---|
| Next.js / React | 16.3.3 / 19.2.8 |
| Prisma / adapter-pg | 7.8.0 / 7.8.0 |
| Design System | A copy of the BPS shadcn registry (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.0 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.3.14) |
| ECharts / Zod | 6.1.0 / 4.4.3 |
| Bun | 1.3.14 (packageManager; pnpm/npm are rejected by `preinstall`) |
| Runtime / PostgreSQL | Docker `oven/bun:1.3.14-slim` / Postgres 17; CI Bun 1.3.14 / Postgres 16 |

The dependency versions above come from `bun.lock`; manifest ranges are not resolved versions. The alias `@/*` points at `src/*`.

## Users

Admins, operators, and the Head (Kepala) of BPS Provinsi Kalimantan Utara. Admins/operators
manage the daily staff data; the Head uses the dashboard and leadership
workflows for decision making. Active roles: `SUPER_ADMIN`, `ADMIN`,
`KEPALA`, `PEGAWAI` (the employee-facing area `/saya`).

## Product Purpose

Menara is the staff information system of BPS Provinsi Kalimantan Utara:
staff data, ABK/staffing formation, promotion and PAK, transfers, study assignments,
staff documents, and the leadership dashboard. It replaces spreadsheet
summaries with one source of information that is fast to read, consistent, and
trustworthy for operations and decision making. Success means
staff data has a single source of truth and leadership makes decisions from the
screen, not from scattered files.

## Positioning

A single source of truth of the agency's staff data with a contracted
sync (a keyset sync API + outbox) and leadership scope restriction per
unit — neighboring spreadsheets or generic SaaS do not hold this agency's
data contract.

## Operating Context

- Main device: an office desktop (monitor ~1366–1920). Tablets and phones may be
  used — especially the Head checking the dashboard away from the desk — so the
  layout must stay usable in a narrow viewport, but desktop is the main optimization target.
- The product's responsive baseline: the sidebar becomes a drawer below `md`, tables scroll
  horizontally inside their container, and there is no horizontal body scroll at 390px.
- The staff data used during development is real staff data —
  real staff PII exists in the dev environment; masking and data minimization
  apply in development too.

## Capabilities and Constraints

- Installed features: staff data, ABK/staffing formation, promotion + PAK, transfers,
  study assignments, staff documents, the leadership dashboard, workbook import
  (`.xls`/`.xlsx` ≤ 20 MB, preview before apply), a consumer sync API with a
  transactional outbox + tombstones.
- Strict authorization per role + the object-level KEPALA scope (the unit subtree; an empty
  scope `[]` is a valid state that must be shown explicitly, not an unbounded
  query).
- PII: address, date of birth, and religion are not exposed; `nomorHp` is restricted;
  NIP/PII masking is required in reports and previews.

## Brand Commitments

The interface character: trustworthy, orderly, warm. The dashboard's visual identity
uses espresso `#451A03`, russet `#78350F`, terracotta `#9A3412`,
amber `#FBBF24`, cream `#FFFBEB`, and a primary navy. The interface does not
follow decorative SaaS patterns that put effects, ornament, or metrics
without context first.

IBM Plex Sans for controls, UI text, and operational page titles.
Fraunces as an opt-in editorial headline (the login hero, big numbers in the
InsightBand). IBM Plex Mono or tabular numbers for numeric data.

## Evidence on Hand

- Real staff data is used in development (see Operating Context).
- The running visual system is documented in `DESIGN.md` (tokens, typography,
  page archetypes, shared components) — every claim can be verified against
  `src/app/globals.css` and `src/presentation/components/`.
- The sync API contract is documented in `docs/sync-api.md`.
- There is no recorded production user feedback yet — do not invent
  testimonials, quotes, or adoption numbers.

## Product Principles

1. A single trusted source of truth — staff data does not fork;
   mutations and the changelog are atomic.
2. Fast to scan for leadership decisions — numbers with context, tables that start
   to be visible without vertical scroll at 1440×900.
3. Orderly and consistent for daily operators — page and component patterns
   are predictable across modules.
4. Staff data security above convenience — scope, masking, and PII
   minimization are not weakened for comfort.

## Accessibility & Inclusion

A WCAG 2.2 Level AA baseline: contrast, a minimum touch target of 44 pixels,
keyboard use, accessible names, `prefers-reduced-motion` support.
Status is not conveyed by color alone.

Foundation and service decisions that have not become active behavior are recorded in [fondasi](docs/fondasi-kepegawaian.md) and [layanan](docs/layanan-kepegawaian.md). Menara records organization data; the Kinara performance system owns work/performance. Cross-system team sync and drafting SK (decree) concepts are still a development direction, not advertised as active features.
