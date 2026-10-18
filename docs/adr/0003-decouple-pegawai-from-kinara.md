# 3. Decouple pegawai from Kinara

Date: 2026-05-22

## Status

Accepted

## Context

The scaffold defined `pegawai.kinara_user_id` as a **required, unique** column,
implying every employee has a corresponding Kinara account.

The real employee data, however, comes from SIMPEG exports and the BPS Kaltara
spreadsheets (~193 employees). Not every employee has — or needs — a Kinara
account. A required `kinara_user_id` would make it impossible to import the
roster at all.

## Decision

`pegawai.kinara_user_id` becomes **nullable** (it stays unique — Postgres allows
multiple NULLs under a unique constraint).

Menara is the system of record for employee data; the Kinara link is optional
metadata that can be populated later for employees who do have a Kinara account.

The `PegawaiProps.kinaraUserId` type in the domain entity is updated to
`string | null` to match.

The internal service-to-service endpoint `/api/internal/pegawai` is unaffected —
it continues to resolve employees that *do* have a `kinara_user_id`.

## Consequences

**Positive**:
- The full employee roster can be imported without inventing fake Kinara IDs.
- Menara stands on its own; Kinara integration is additive, not a prerequisite.

**Negative**:
- Code that reads `kinaraUserId` must handle `null`.
- Linking an employee to Kinara becomes a separate, explicit action.

**Neutral**:
- The uniqueness guarantee is preserved for employees that are linked.
