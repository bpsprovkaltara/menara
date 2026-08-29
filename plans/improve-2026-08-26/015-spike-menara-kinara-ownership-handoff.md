# Plan 015 (spike): Scope the Menara→Kinara Tim Kerja ownership handoff into an implementation-ready spec

> **Executor instructions**: This is a design/spike plan — its deliverable
> is a scoped implementation spec (following this repo's
> `superpowers:brainstorming` → `superpowers:writing-plans` workflow) and a
> resolved decision on the 7 open questions below, not application code.
> Update the status row for this plan in `plans/improve-2026-08-26/README.md`
> when done.
>
> **Hard dependency check (run first)**: `grep -rl "TimKerja" src/ prisma/`
> in the Menara repo. If this returns zero matches, Tim Kerja has not been
> built yet — STOP immediately (see STOP conditions); this plan cannot
> proceed until `plans/improve-2026-08-26/014-spike-tim-kerja-currency-check.md`'s
> module has actually landed in code, not just been confirmed current on
> paper.

## Status

- **Priority**: P3 (direction — maintainer's call on timing)
- **Effort**: L (spike itself is M; the actual cross-repo implementation is
  L and tracked separately once this spike produces a spec)
- **Risk**: LOW (this plan is investigation + spec-writing, no code changes)
- **Depends on**: `plans/improve-2026-08-26/014-spike-tim-kerja-currency-check.md`
  (Tim Kerja must exist in Menara before this integration can be designed
  concretely — the mapping this plan designs needs a real
  `TimKerja` entity to map from)
- **Category**: direction
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

A full architecture audit already exists —
`docs/audits/2026-08-24-menara-kinara-tim-kerja-integration-audit.md` (644
lines) — recommending Menara become the sole source-of-truth for
organizational facts (Pegawai, Unit Kerja, Tim Kerja, membership, Ketua
Tim) while Kinara remains source-of-truth for work/performance facts
(periode, IKU, RK, proyek, aktivitas, penugasan). The audit's own stated
confidence: "HIGH for the ownership separation and projection need; MEDIUM
for per-resource-type lock details, because the resource inventory and
operational workflow haven't been decided item-by-item" (§1). This is
strong, already-grounded direction — the goal of this plan is not to
re-derive the architecture (the audit already did that carefully), but to
turn its still-open decisions into a concrete, buildable spec.

Section 13 of the audit lists 7 open questions **deliberately left
undecided** — this plan's core job is resolving (or explicitly deferring
with a stated reason) each one, then feeding the resolved decisions into a
proper spec via this repo's existing brainstorming → writing-plans
pipeline, since a cross-repo integration touching auth/lock semantics is
exactly the kind of work that skill pipeline exists for.

## Current state

- `docs/audits/2026-08-24-menara-kinara-tim-kerja-integration-audit.md` —
  read in full before starting this plan (it's substantial: verdict §1,
  agreed business decisions §2, evidence §3, bounded-context/ownership
  matrix §4, target model §5, `ATASAN`/Ketua Tim/Ketua Proyek rules §6,
  leadership-change lifecycle + lock workflow §7, Tim Kerja sync contract
  §8, audit findings §9, implementation roadmap §10, acceptance criteria +
  test strategy §11, pre-mortem §12, **open questions §13**, handoff brief
  §14, code references §15, architecture decision summary §16).
- The 7 open questions from §13 (verbatim):
  1. Can secondary membership cross Unit Kerja boundaries, or only within
     the leading unit's subtree? Determines Menara-side validation and
     scope policy.
  2. Is Tim Kinerja (Kinara-side) persistent across periods with a
     snapshot, or one instance per period? Determines the unique key shape:
     `menaraTimKerjaId` alone vs. `(menaraTimKerjaId, periodeId)`.
  3. Which resources actually need to lock when the ketua changes: Proyek,
     RK Ketua, RK Anggota, Aktivitas, Laporan Bulanan, Siklus Penugasan, or
     some subset?
  4. Can a Ketua Proyek who is NOT the Ketua Tim resolve a lock on their
     own proyek, or only the new ketua/an admin?
  5. What's the manual-sync SLA for the initial phase, and who is the
     operator/RACI?
  6. How does a new employee's Kinara user account get activated, given
     current sync can deactivate a local user
     (`PrismaMenaraSyncRepository.ts:110-114` — in the Kinara repo, not
     this one)?
  7. When (if ever) is SSO/IdP considered? Not required for initial
     ownership sync.
- Handoff brief (§14) already states: Objective (integrate Tim Kerja
  ownership Menara→Kinara without dual-write, project Ketua Tim/`ATASAN`,
  preserve active work via lock–reassign), Non-goals (no SSO, no shared
  database, no write-back Kinara→Menara, no automatic mutation of active
  work without audit, no unrelated refactoring), Constraints (Menara core
  stays framework-free with `Result`-returning use cases; Menara team sync
  must follow the transactional outbox + data-minimization pattern already
  used for pegawai sync; Kinara core stays framework-free; Kinara sync must
  not hold a transaction open across a network call; authorization must be
  server-side and resource-level), and Acceptance criteria (7 items, listed
  in the audit — re-read them, don't re-derive from scratch).
- This is a **cross-repo** effort — Kinara is a separate repository. This
  plan (and any spec it produces) can only speak authoritatively about the
  Menara side; anything touching Kinara's actual code needs equivalent
  investigation in that repo, which is out of scope for this Menara-repo
  `/improve` run — treat Kinara-side specifics from the audit as informed
  assumptions to validate with whoever owns that repo, not as ground truth
  this plan can independently confirm.

## Scope

**In scope** (what this plan produces):
- A resolution (decision + one-line rationale) for each of the 7 open
  questions in §13 — where a question genuinely can't be resolved without
  the Kinara repo owner's input (likely #2, #5, #6 — anything requiring
  Kinara-side knowledge this repo's context can't supply), explicitly mark
  it "needs Kinara-side owner decision" rather than guessing.
- A brainstorming-and-spec pass (invoke `superpowers:brainstorming`,
  following its normal flow: clarifying questions, 2-3 approaches with
  trade-offs, presented design, written spec) scoped specifically to the
  **Menara-side** half of this integration: what changes to `TimKerja`
  (once it exists per Plan 014), its membership model, and its
  outbound-sync contract are needed to support the projection Kinara will
  consume. The spec should NOT attempt to design Kinara-side lock/
  reassignment mechanics in detail (that's Kinara's repo's job) — it should
  define the **contract boundary**: what Menara publishes, in what shape,
  under what consistency guarantees, matching this codebase's existing
  transactional-outbox pattern (`src/core/services/pegawai-change-log.ts`)
  as precedent.
- The resulting spec saved to
  `docs/superpowers/specs/YYYY-MM-DD-tim-kerja-kinara-sync-design.md`, per
  this repo's brainstorming skill convention.

**Out of scope** (do NOT do this under this plan):
- Do NOT write any Menara or Kinara application code — this plan's
  deliverable is the spec, not the implementation.
- Do NOT modify the existing `pegawai` sync contract
  (`docs/SYNC-API.md`, `src/app/api/sync/v1/pegawai/*`) — the audit is
  explicit that Tim Kerja sync is a separate, new contract, not a change to
  the existing one.
- Do NOT attempt to resolve Kinara-side-only questions (lock granularity
  per resource type, Kinara's own account-activation flow) without input
  from whoever owns that repo — mark them as pending, don't guess to make
  this spike feel more complete than it can honestly be.
- Do NOT start this plan at all until Tim Kerja (Plan 014's dependency)
  actually exists in code — see the hard dependency check at the top.

## Steps

### Step 1: Confirm the dependency is satisfied

**Verify**: `grep -rl "TimKerja" src/ prisma/` returns matches (Tim Kerja
module exists). If zero matches, STOP per the note at the top of this plan
— do not proceed with speculative design against a module that doesn't
exist yet.

### Step 2: Read the full audit document

Read `docs/audits/2026-08-24-menara-kinara-tim-kerja-integration-audit.md`
end to end — §1 through §16. This plan's "Current state" section
summarizes the most load-bearing parts, but the full document (especially
§5 "Model target", §7 "Lifecycle perubahan ketua dan lock workflow", and
§9 "Temuan audit") has detail this summary intentionally compresses.

**Verify**: You can restate, in your own words, the target ownership model
from §4 and the lock/reassign lifecycle from §7.

### Step 3: Resolve or flag each of the 7 open questions

For each question in §13, write a one-paragraph resolution: either a
concrete decision with rationale (grounded in what's now known about the
actual `TimKerja` implementation from Plan 014, which the original audit
couldn't reference since it predates that module's build), or an explicit
"needs Kinara-repo-owner input, here's why" flag.

**Verify**: All 7 questions have either a decision or an explicit
escalation flag — none silently skipped.

### Step 4: Run brainstorming for the Menara-side contract design

Invoke `superpowers:brainstorming`, scoped as described in "Scope" above.
Follow its normal process: explore the now-existing `TimKerja` module's
actual shape (entity, repository, use cases from Plan 014's build), ask
clarifying questions about anything this plan's context doesn't resolve,
propose 2-3 approaches for the outbound sync contract shape (e.g.
snapshot-only like the pegawai sync API vs. a different shape given Tim
Kerja's likely lower volume/change-rate), and present the design in
sections for approval before writing it up.

**Verify**: A design is presented and — if this plan is being executed
interactively with a human able to approve it — approved before writing
the spec file. If running non-interactively, proceed per the brainstorming
skill's own non-interactive fallback guidance.

### Step 5: Write and self-review the spec

Follow the brainstorming skill's own spec-writing and self-review steps
(placeholder scan, internal consistency, scope check, ambiguity check).
Save to `docs/superpowers/specs/YYYY-MM-DD-tim-kerja-kinara-sync-design.md`.

**Verify**: The spec passes its own self-review checklist (per the
brainstorming skill's process) with no placeholders, contradictions, or
unresolved ambiguity in the Menara-side scope.

## Done criteria

- [ ] `grep -rl "TimKerja" src/ prisma/` confirmed non-empty before starting
      (dependency satisfied)
- [ ] All 7 open questions from the audit's §13 have a decision or an
      explicit escalation flag
- [ ] A new spec exists at
      `docs/superpowers/specs/YYYY-MM-DD-tim-kerja-kinara-sync-design.md`,
      scoped to the Menara-side contract only
- [ ] The spec passed the brainstorming skill's self-review checklist
- [ ] `plans/improve-2026-08-26/README.md` status row updated, noting
      whether any open questions remain escalated to the Kinara repo owner

## STOP conditions

Stop and report back (do not improvise) if:

- Tim Kerja does not yet exist in code (Step 1's check fails) — do not
  design against a module that isn't built.
- Any of the 7 open questions requires a business decision (not a
  technical one) that neither this repo's docs nor a reasonable default
  can resolve — escalate to the user/maintainer explicitly rather than
  picking an answer to keep the spike moving.
- The brainstorming pass reveals the Menara-side contract can't be cleanly
  separated from Kinara-side lock mechanics (i.e. the boundary the audit
  drew in §4 doesn't hold up once `TimKerja`'s real shape is known) — this
  would mean the original audit's bounded-context split needs revisiting,
  which is a bigger decision than this spike should make alone; report the
  specific conflict instead.

## Maintenance notes

- This spike explicitly produces a SPEC, not a plan — once approved, run
  `/improve plan <description>` or the brainstorming skill's own handoff to
  `superpowers:writing-plans` to turn it into an executable implementation
  plan, following this repo's standard `entity/port → test use case →
  adapter → Zod → composition → route → UI` ordering.
- The Kinara-side half of this integration needs its own equivalent spike
  in that repo, informed by whatever decisions this plan resolves for the
  Menara side — coordinate timing so the two don't diverge on the contract
  shape.
