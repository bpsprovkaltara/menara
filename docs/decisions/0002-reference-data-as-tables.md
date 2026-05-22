# 2. Reference data as tables, not enums

Date: 2026-05-22

## Status

Accepted

## Context

The source spreadsheets contain several reference sheets — `Golongan`, `Jafung`,
`Nilai SKP`, `AK_Fungsional`, `Keterangan Mutasi`, `Keterangan TBIB`. These are
not just label lists: they hold **numeric, regulation-driven values** —
coefficients, credit-point thresholds, scoring weights.

These values change when government regulations change (e.g. a new Perban or
Kepka). The scaffold already uses Prisma `enum`s for fixed code lists such as
`JenisJabatan` and `StatusPegawai`. Modelling regulation-driven reference data
the same way would mean a code change and a deploy every time a threshold moves.

## Decision

Regulation-driven reference data is stored in **database tables**, not enums:
`golongan`, `jenjang_jabatan`, `predikat_skp`, `ak_fungsional`, `parameter_poin`.

Prisma `enum`s remain only for code values that are intrinsically fixed and
never edited by users — `JenisKelamin`, `StatusPengisian`, `KategoriJenjang`,
`JenisSatker`, `ModulPoin`, and the existing scaffold enums.

The tables are seeded from `prisma/seed-data/*.json` and will become
admin-editable in a later phase.

## Consequences

**Positive**:
- Admins can adjust thresholds and weights without a code change or deploy.
- Scoring and projection logic reads current values from the database.
- Reference values are reviewable as committed JSON fixtures.

**Negative**:
- Calculations require a database lookup instead of a constant.
- Seed data must be kept in sync with the latest regulation.

**Neutral**:
- Enums and reference tables coexist; the test is "does a regulation change this
  value?" — if yes, table; if no, enum.
