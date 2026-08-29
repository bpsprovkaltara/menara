# Plan 017 (spike): Design the ABK usul-setujui workflow letting KEPALA propose workforce moves for ADMIN approval

> **Executor instructions**: This is a design/spike plan — its deliverable
> is a design document (via `superpowers:brainstorming`) with 2-3 proposed
> approaches, open questions, and a recommendation, not application code.
> Do NOT implement anything under this plan; the brainstorming skill's own
> hard gate already forbids writing code before a design is approved.
> Update the status row for this plan in `plans/improve-2026-08-26/README.md`
> when done.

## Status

- **Priority**: P3 (direction — maintainer's call on whether/when to build this)
- **Effort**: S (this spike) / M (the actual feature, once designed, per
  the ADR's own framing of it as a near-term increment, not a rewrite)
- **Risk**: LOW (this plan is design-only, no code changes)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

Today, KEPALA has read-only access to `rencana_penugasan` (workforce
planning) — confirmed directly:
`src/app/api/v1/rencana-penugasan/route.ts` gates `GET` with `requireRole([
SUPER_ADMIN, ADMIN, KEPALA])` but gates `POST` with `requireWrite()`
(ADMIN/SUPER_ADMIN only); `[id]/route.ts` gates both `PATCH` and `DELETE`
the same way. This matches
`docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md`'s explicit
"Keputusan 3" (decision 3): "Rencana ditulis ADMIN/SUPER_ADMIN saja; KEPALA
read-only" (plans are written by ADMIN/SUPER_ADMIN only; KEPALA is
read-only).

The same ADR's header states: "Stage 5: sebagian selesai — realisasi
rencana (lihat bawah); penghapusan `KebutuhanPegawaiDetail` dan alur
usul-setujui KEPALA masih ditunda" (Stage 5: partially done — plan
realization is done; removing `KebutuhanPegawaiDetail` and the KEPALA
propose-approve workflow are still deferred) and its "## Ditunda"
(Deferred) section repeats this explicitly. This is framed as a
**deliberate near-term simplification, not a rejected idea** — the ADR's
own words treat it as a legitimate next increment. Unlike the other three
direction findings in this audit (Tim Kerja, Menara→Kinara handoff,
unit-kerja tree view), **no design document exists yet at all** for this
one — no spec file, no implementation plan. This plan's job is to produce
that missing design via this repo's standard brainstorming process, not to
build the feature itself.

## Current state

- `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` — read the
  relevant sections yourself before starting: header (lines ~1-10, "Stage
  5: sebagian selesai... alur usul-setujui KEPALA masih ditunda"),
  "Keputusan 3" in the decisions table (~line 27, "Rencana ditulis
  ADMIN/SUPER_ADMIN saja; KEPALA read-only"), and the "## Ditunda" section
  near the end (~line 197-199, repeats the deferral). This ADR is the
  entire existing documentation of this gap — there is no further detail
  on what "usul-setujui" (propose-approve) should actually look like
  mechanically.
- `src/app/api/v1/rencana-penugasan/route.ts` — current `GET`/`POST` gating
  (confirmed): `GET` allows `[SUPER_ADMIN, ADMIN, KEPALA]` via
  `requireRole`, scoped via `resolveUnitScopeForSession` (imported at the
  top of the file); `POST` requires `requireWrite()` (ADMIN/SUPER_ADMIN
  only, per `WRITE_ROLES` in `src/shared/lib/roles.ts` — read that file to
  confirm KEPALA is not in `WRITE_ROLES`, consistent with `CLAUDE.md`'s
  statement that KEPALA is "bukan anggota `WRITE_ROLES`").
- `src/app/api/v1/rencana-penugasan/[id]/route.ts` — `PATCH`/`DELETE` both
  require `requireWrite()`.
- `src/core/entities/RencanaPenugasan.ts` and
  `src/core/repositories/IRencanaPenugasanRepository.ts` — read these to
  understand the current entity/status shape before proposing a new status
  field or workflow state (a propose-approve flow likely needs a new status
  distinguishing "ADMIN-authored, active" from "KEPALA-proposed, pending
  approval" — but do not assume this shape without reading the current
  entity first).
- `src/core/use-cases/rencana-penugasan/` — the existing
  Create/Update/Delete/Realisasi use cases (read during this audit's
  correctness pass) are the precedent for how any new "propose"/"approve"/
  "reject" use cases should be structured (Clean Architecture: entity/port
  → use case → Prisma adapter → Zod → composition → route).
- Precedent for a similar "propose then act" pattern elsewhere in this
  codebase: `SaranPromosi` (`src/core/use-cases/abk/SaranPromosi.ts`) is
  read-only/advisory — it suggests promotions but requires the user to
  manually create a rencana (no auto-apply). This is a useful reference for
  "advisory enforced, not just promised" design (see its own file's
  comments about a read-only Prisma proxy in its test) but is NOT the same
  shape as what this plan needs — `SaranPromosi` never persists a proposal
  state; KEPALA's usul-setujui workflow would need a persisted,
  stateful proposal that an ADMIN later approves or rejects, which is a
  different (bigger) mechanism.

## Scope

**In scope** (what this plan produces):
- A design document produced via `superpowers:brainstorming`, covering (at
  minimum): what "propose" means mechanically (does KEPALA create a
  first-class `RencanaPenugasan` in a new "PROPOSED" status, or a separate
  lighter-weight `UsulanRencana` entity referencing a not-yet-existing
  rencana?), what "approve"/"reject" mean (does approval simply flip status
  to whatever ADMIN-authored rencana already means, preserving one entity
  and one audit trail — or does it require ADMIN to review-then-recreate?),
  what happens to a rejected proposal (soft-deleted? kept for audit with a
  terminal status?), and how this interacts with the existing
  `realisasi()` flow (a proposal presumably cannot be realized until
  approved — where does that guard live?).
- 2-3 concrete approaches with trade-offs, per the brainstorming skill's
  normal process, with a recommendation.
- Saved to `docs/superpowers/specs/YYYY-MM-DD-abk-usul-setujui-kepala-design.md`.

**Out of scope** (do NOT do this under this plan):
- Do NOT implement any part of this workflow — no new entity, use case,
  route, or UI. The brainstorming skill's own hard gate already prevents
  this; this plan does not override that gate.
- Do NOT change the current KEPALA read-only enforcement
  (`requireWrite()` gating on `POST`/`PATCH`/`DELETE`) — that stays exactly
  as it is until a design is approved and a separate implementation plan
  executes it.
- Do NOT design a general-purpose "approval workflow engine" reusable
  across other modules — scope this specifically to
  `RencanaPenugasan`/ABK; a generic engine is a much bigger, different
  decision the ADR does not ask for and this plan should not sneak in.

## Steps

### Step 1: Read the ADR and current code fully

Read `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` end to end
— not just the sections quoted above; the full context of Stage 5, why
plans are ADMIN-authored today, and how `realisasi()` works matters for
designing what "approved" should unlock. Also read
`src/core/entities/RencanaPenugasan.ts`,
`src/core/repositories/IRencanaPenugasanRepository.ts`, and the existing
`rencana-penugasan` use cases in full.

**Verify**: You can describe the current `RencanaPenugasan` entity's status
model (or lack thereof) precisely, and explain how `realisasi()` currently
decides a rencana is eligible for realization.

### Step 2: Run brainstorming

Invoke `superpowers:brainstorming`. Follow its process: explore context
(done in Step 1), ask clarifying questions one at a time — likely covering
things like: should a KEPALA's proposal require a specific target formasi/
pegawai, same as an ADMIN-authored rencana, or can it be looser (e.g. "I
want to move someone into this formasi, ADMIN fills in the details")?
should there be a notification/inbox for ADMIN to review pending proposals,
or is a filtered list view (`statusUsulan = PENDING`) sufficient for a v1?
what happens if the same formasi/pegawai combination is proposed by two
different KEPALA — first-come-first-served, or does ADMIN see both? — then
propose 2-3 approaches (e.g. "new status on the existing entity" vs.
"separate lightweight proposal entity that becomes a real rencana only on
approval") with trade-offs, and present the design for approval before
writing it up.

**Verify**: A design is presented and — if this plan is being executed
interactively — approved before writing the spec file.

### Step 3: Write and self-review the spec

Follow the brainstorming skill's spec-writing and self-review steps.
Save to
`docs/superpowers/specs/YYYY-MM-DD-abk-usul-setujui-kepala-design.md`.

**Verify**: The spec passes its own self-review checklist (placeholder
scan, internal consistency, scope check, ambiguity check).

## Done criteria

- [ ] `docs/decisions/2026-08-03-perencanaan-abk-multi-tahun.md` read in
      full, current `RencanaPenugasan` entity/use-cases read in full
- [ ] `superpowers:brainstorming` invoked and completed through to an
      approved (or, if non-interactive, best-effort finalized) design
- [ ] A new spec exists at
      `docs/superpowers/specs/YYYY-MM-DD-abk-usul-setujui-kepala-design.md`
- [ ] The spec passed the brainstorming skill's self-review checklist
- [ ] No application code was written or modified under this plan
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The brainstorming process surfaces that this feature actually requires a
  business decision only the product owner can make (e.g. "can a KEPALA
  propose a move for an employee outside their own subtree scope?") — this
  is exactly the kind of decision the brainstorming skill is designed to
  escalate to the user one question at a time; do not default-answer a
  scope/authorization question on your own judgment given how sensitive
  KEPALA scope semantics are elsewhere in this codebase (see `CLAUDE.md`'s
  KEPALA scope invariants).
- You find that implementing this well actually requires touching the
  Sync API, transactional outbox, or PII-minimization contracts in any way
  — if so, stop and flag this loudly, since those areas have hard
  invariants (per `CLAUDE.md`) that this ABK-focused spike should not
  casually redesign around.

## Maintenance notes

- Once approved, the resulting spec should go through
  `superpowers:writing-plans` to become an executable implementation plan,
  following this repo's standard layering order.
- This workflow will interact with `RealisasiRencanaPenugasan` (see
  `plans/improve-2026-08-26/004-fix-rencana-realisasi-race.md` in this same
  batch, which hardens that use case's concurrency safety) — whoever
  designs the approve/reject mechanism should read that plan too, since a
  proposal-to-rencana transition is a similar "state transition that must
  not race" concern.
