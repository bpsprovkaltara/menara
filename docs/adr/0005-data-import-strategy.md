# 5. Data import strategy

Date: 2026-05-22

## Status

Accepted

## Context

The initial data lives in five `.xls`/`.xlsx` files in `docs/`. They are messy:
multi-row headers, merged cells, formula columns, and at least one broken
`#REF!`. The application needs this data in PostgreSQL, and the team needs a way
to refresh it over time.

Two extremes were considered: a throwaway one-time script, or a full in-app
Excel-upload feature from day one. The first leaves no path for updates; the
second is significant UI work that would delay the data foundation.

## Decision

A phased approach:

1. **Now (Phase 1)** — convert the spreadsheets once into clean, committed JSON
   fixtures under `prisma/seed-data/`. Two scripts consume them:
   - `prisma/seed.ts` (`npm run db:seed`) — reference data + 6 satker.
   - `prisma/import-pegawai.ts` (`npm run db:import`) — the ~193-employee roster.
2. **Later (Phase 6)** — an in-app Excel upload feature so admins can refresh
   data themselves, superseding the import script.

Converting to committed JSON fixtures (rather than reading `.xls` at runtime)
keeps seeding deterministic, reviewable in diffs, and free of a runtime
spreadsheet-parsing dependency.

## Consequences

**Positive**:
- Deterministic, idempotent seeding; fixtures are reviewable in code review.
- No spreadsheet-parsing library in the application runtime.
- A clear, low-risk path to the data foundation without blocking on UI work.

**Negative**:
- Re-importing updated spreadsheets means re-running the conversion until the
  Phase 6 upload feature exists.
- The JSON fixtures are a point-in-time snapshot and can go stale.

**Neutral**:
- Both scripts are idempotent (upsert by natural key), so they are safe to
  re-run.
