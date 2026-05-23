# 4. Projections are computed, not stored

Date: 2026-05-22

## Status

Accepted

## Context

The source spreadsheets mix two kinds of data in the same grid:

- **Anchor data** — facts entered by a human (PAK starting value, performance
  rating, staffing need and existing count).
- **Derived data** — values produced by formulas (monthly PAK figures, the
  `0/1` promotion flags, `selisih = kebutuhan − existing`).

Storing derived values alongside anchor data is fragile. The sheet `AK 2024`
already contains broken `#REF!` cells — a derived column whose formula lost its
input. Persisting derived columns in the database would reproduce that class of
bug: stale or inconsistent values when an input changes.

## Decision

The database stores **only anchor data**. Derived values are computed on demand
in use-cases:

- Monthly PAK projection → `HitungProyeksiPAK` use-case (no monthly columns).
- `selisih` → computed as `kebutuhan − existing` (not a stored column).
- Length of service and age → computed from `tmt_cpns` / `tanggal_lahir`.
- Transfer / study-leave point breakdowns → computed from `profil_pengembangan`
  and `parameter_poin`; only the resulting totals are persisted.

Yearly anchor data uses **long format** — one row per `(entity, tahun)` — so a
new projection year adds rows, not columns or schema changes.

## Consequences

**Positive**:
- A single source of truth; derived values cannot drift from their inputs.
- No `#REF!`-class staleness; changing an input changes every projection.
- Adding a projection year requires no migration.

**Negative**:
- Projection figures are recomputed per request; a snapshot/cache table may be
  added later if a performance need is proven.

**Neutral**:
- Calculation logic lives in the `core` use-case layer, where it is unit-testable
  in isolation from the database.
