# Menara

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

| Technology | Locked version or source |
|---|---|
| Next.js / React | 16.5.0 / 19.3.1 |
| Prisma / adapter-pg | 7.10.1 / 7.10.1 |
| Design System | BPS shadcn registry copies (`components.json`, shadcn 4.22.1) |
| Tailwind / TypeScript | 4.3.5 / 5.9.3 |
| NextAuth / test runner | 5.0.0-beta.32 / `bun test` (Bun 1.4.5) |
| ECharts / Zod | 6.1.0 / 4.6.7 |
| Bun | 1.4.5 in `packageManager`. `preinstall` rejects pnpm and npm. |
| Runtime / PostgreSQL | Docker `oven/bun:1.4.5-slim`. Compose and CI use PostgreSQL 16. |

`bun.lock` records the resolved dependencies. `@/*` resolves to `src/*`.

## Users

Administrators, operators and heads at BPS Provinsi Kalimantan Utara. Administrators and operators maintain employee records. Heads use dashboards and leadership workflows to make decisions. App roles are `SUPER_ADMIN`, `ADMIN`, `KEPALA` and `PEGAWAI`. Employees use `/saya`.

## Product Purpose

Menara holds employee records, ABK and formation data, promotions and PAK, transfers, study assignments and personnel documents. It replaces scattered spreadsheets with one source of employee facts that operators can maintain and heads can use for decisions.

## Positioning

Menara owns the organization's employee records. It exposes a keyset Sync API with a transactional outbox and scopes leadership access by unit.

## Operating Context

- Optimize for desktop office monitors from about 1366 to 1920 pixels wide. Keep layouts usable on tablets and phones, where heads may check dashboards away from their desks.
- Below `md`, the sidebar becomes a drawer. Wide tables scroll inside their container. The page itself has no horizontal scrolling at 390px.
- Development can contain real employee data. Mask and minimize PII in development, reports and previews.

## Capabilities and Constraints

- Employee records, staffing and formation, promotions and PAK, transfers, study assignments, personnel documents and leadership dashboards are available.
- Workbook import accepts `.xls` and `.xlsx` up to 20 MB with preview before apply. Employee sync uses a transactional outbox and tombstones.
- KEPALA access is limited to its unit subtree. An empty scope (`[]`) displays explicitly and grants no records.
- The app limits exposure of phone numbers and protects address, date of birth and religion. Mask NIP and other personal data in previews and reports.

## Brand Commitments

The interface is clear, orderly and warm. The dashboard pairs primary navy with espresso `#451A03`, russet `#78350F`, terracotta `#9A3412`, amber `#FBBF24` and cream `#FFFBEB`. Show metrics with context and reserve decorative effects for purposeful use.

Use IBM Plex Sans for controls, UI text and operational page titles. Fraunces is an opt-in display face for the login hero and selected large InsightBand metrics. Use IBM Plex Mono or tabular figures for numeric data.

## Evidence on Hand

- The implemented visual system is documented in `DESIGN.md` and backed by `src/app/globals.css` and `src/presentation/components/`.
- The employee synchronization contract lives in `docs/sync-api.md`.
- Production feedback, testimonials and adoption figures have yet to be recorded.

## Product Principles

1. Keep one trusted source of employee facts. Write changes and changelog entries atomically.
2. Make leadership screens scannable. Give numbers context and show the start of the table without vertical scrolling at 1440×900.
3. Keep page and component patterns predictable across modules for daily operators.
4. Protect employee data through scope, masking and data minimization.

## Accessibility & Inclusion

Target WCAG 2.2 Level AA with keyboard access, visible focus, accessible names, contrast, 44-pixel touch targets and support for `prefers-reduced-motion`. Convey status with more than color.

Menara records organizational facts. Kinara owns work and performance records. The [employee foundation](docs/fondasi-kepegawaian.md) and [employee services contract](docs/layanan-kepegawaian.md) distinguish current behavior from planned decisions.
