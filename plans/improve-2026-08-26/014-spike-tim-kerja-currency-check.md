# Plan 014 (spike): Verify Tim Kerja spec/plan currency, then hand off for execution

> **Executor instructions**: This is a design/spike plan, not a code-change
> plan — its deliverable is a currency check and a go/no-go decision, not a
> diff. Follow the steps, then STOP at the handoff point described in "Done
> criteria" rather than starting implementation yourself unless explicitly
> told to continue. Update the status row for this plan in
> `plans/improve-2026-08-26/README.md` when done.
>
> **Drift check (run first)**: `git diff --stat 359791b..HEAD -- prisma/schema.prisma src/core/use-cases/tugas-belajar/HitungSkorTugasBelajar.ts src/core/use-cases/dashboard/RingkasanStatistikSDM.ts` and `grep -rl "TimKerja" src/ prisma/`.
> If the grep returns any match, someone has already started building this
> module since the spec was written — STOP immediately and report what
> exists; do not proceed with this plan (see STOP conditions).

## Status

- **Priority**: P3 (direction — maintainer's call on timing, not a bug)
- **Effort**: S (this plan) / L (the actual Tim Kerja build, tracked separately)
- **Risk**: LOW (this plan is read-only investigation)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

Unlike the other direction findings in this audit, Tim Kerja is not a "needs
a design" gap — it already has both a fully-approved design spec
(`docs/superpowers/specs/2026-08-24-tim-kerja-design.md`, "Status: Disetujui,
implementasi ditunda" — approved, implementation deferred) AND a complete,
execution-ready, task-by-task implementation plan
(`docs/superpowers/specs/2026-08-24-tim-kerja-implementation-plan.md`,
written for the `superpowers:subagent-driven-development` workflow with
checkbox tasks and commit/reviewer gates per task). Confirmed via direct
read: `grep -rl "TimKerja" src/ prisma/` returns zero matches — nothing has
been built yet.

Both documents were written the same day as this audit (2026-08-24) against
a specific base commit — this plan's job is a lightweight currency check
(confirm nothing has drifted since, since neither the domain model nor the
plan changes based on this audit's findings) and then handing off to
whoever will actually execute it. This audit does not re-litigate the design
— that would duplicate work the spec authors already did carefully — it
verifies the spec is still safe to execute as-is.

## Current state

- `docs/superpowers/specs/2026-08-24-tim-kerja-design.md` — "Modul Tim
  Kerja — Pengelompokan Pegawai Lintas Sumbu Jabatan". Confirmed via direct
  read (§1.1): grep of `tim|kelompok|gugus|satgas|poklak|seksi` across
  `prisma/schema.prisma` and `src/` finds only two irrelevant string
  literals (a scoring-criteria label and dashboard age/rank bucket names,
  both unrelated to team membership) — this is genuinely greenfield, not an
  extension of existing code. The spec explicitly scopes itself to NOT
  touch the Sync API or the `pegawai` table contract.
- `docs/superpowers/specs/2026-08-24-tim-kerja-implementation-plan.md` —
  full task breakdown, references the design spec's SQL migration and
  Prisma schema verbatim (§4.1, §4.2, §5.3, §8, §9 of the design doc) rather
  than duplicating them, and follows this repo's mandatory implementation
  order (entity/port → test use case → adapter → Zod → composition → route
  → UI).
- Both documents are currently **uncommitted** in the working tree (`git
  status` shows `docs/superpowers/` as untracked) — confirm whether they've
  since been committed before starting (see Step 1).
- Two other direction findings in this audit (`plans/015-...` and, more
  loosely, `plans/016-...`) reference or build on Tim Kerja existing —
  Plan 015 (Menara→Kinara org-membership handoff) explicitly depends on
  this module landing first.

## Commands you will need

| Purpose | Command | Expected result |
|---|---|---|
| Confirm nothing built yet | `grep -rl "TimKerja" src/ prisma/` | no matches |
| Confirm docs are tracked/current | `git log --oneline -- docs/superpowers/specs/2026-08-24-tim-kerja-design.md docs/superpowers/specs/2026-08-24-tim-kerja-implementation-plan.md` | shows commit history, or confirms still untracked |
| Check current schema for drift | `grep -n "model Pegawai\b" -A5 prisma/schema.prisma` | matches what the spec's §4 assumes (re-read the spec's exact schema section and compare) |

## Scope

**In scope** (what this plan produces):
- A short written currency-check report (can be a comment in the plan's
  status update, or a new short file — your call, doesn't need to be
  elaborate) confirming: (a) the spec's factual claims about current code
  (§1.1's grep results, any file:line references) still hold against the
  live repo, (b) nothing under `TimKerja` naming has been started, (c) the
  implementation plan's referenced base state (schema, existing use cases
  it says to follow as patterns, e.g. `TetapkanKepalaSatker`) still matches.
- A go/no-go recommendation: either "still current, ready to execute
  as-is" or "specific section N needs re-verification because X changed."

**Out of scope** (do NOT do this under this plan):
- Do NOT write any Tim Kerja code, migration, or entity — that's the
  existing implementation plan's job, to be executed as its own separate
  effort (likely via `superpowers:subagent-driven-development`, per its own
  header), not bundled into this currency-check.
- Do NOT rewrite or "improve" the existing spec/implementation-plan
  documents — if you find they're still current, leave them untouched; if
  you find drift, report exactly what drifted and let whoever owns this
  decide whether to patch the spec or re-run brainstorming.
- Do NOT commit `docs/superpowers/` on this plan's behalf — whether/when to
  commit those pre-existing uncommitted docs is the repo owner's call, not
  something this plan should do silently.

## Steps

### Step 1: Confirm the documents' tracking state

**Verify**: `git status --porcelain docs/superpowers/` — note whether these
two files are still untracked (as they were when this audit ran) or have
since been committed. Report this either way; do not commit them yourself.

### Step 2: Re-verify the design spec's factual claims

Re-run every `grep`/file-check the spec's §1.1 and §2 (if present) cite as
evidence, exactly as written in the spec, and confirm each still returns
the same result. The spec was written to be "executed without any
conversation context" and lists its evidence precisely for this reason —
use it.

**Verify**: Every cited grep/check in the design spec's evidence sections
returns the same result today as the spec claims.

### Step 3: Re-verify the implementation plan's assumed base state

The implementation plan says it follows the precedent of
`TetapkanKepalaSatker` for transactional membership mutations + audit
logging. Confirm `TetapkanKepalaSatker.ts` still exists at the referenced
path and still has the shape the implementation plan assumes (read it
yourself — it's short, already read in full during this audit's
correctness pass).

**Verify**: `TetapkanKepalaSatker.ts`'s transaction + audit-log pattern (the
one this new module is told to mirror) matches what the implementation plan
describes.

### Step 4: Produce the go/no-go report

Write a short summary (in your final report to whoever dispatched this
plan, or as a brief addendum to the plan's status row in
`plans/improve-2026-08-26/README.md`) stating either:
- "Tim Kerja spec + implementation plan confirmed current as of commit
  `<SHA>`. Ready to execute via `superpowers:subagent-driven-development`
  against `docs/superpowers/specs/2026-08-24-tim-kerja-implementation-plan.md`."
- OR: "Section X of the spec/plan has drifted: `<specifics>`. Recommend
  `<specific fix — e.g. a quick patch to the affected section, or a fresh
  brainstorming pass if the drift is structural>` before executing."

## Done criteria

- [ ] `grep -rl "TimKerja" src/ prisma/` reconfirmed as zero matches (or, if
      not zero, this plan STOPPED per the STOP conditions instead of
      proceeding)
- [ ] Every evidence citation in the design spec's problem-statement section
      re-verified against current code
- [ ] The implementation plan's `TetapkanKepalaSatker` precedent re-verified
- [ ] A go/no-go report produced (Step 4)
- [ ] `plans/improve-2026-08-26/README.md` status row updated with the
      go/no-go outcome

## STOP conditions

Stop and report back (do not improvise) if:

- `grep -rl "TimKerja" src/ prisma/` returns ANY match — this means someone
  has already started this module since the spec was written; do not
  proceed with a currency check against a spec that may now conflict with
  in-progress work. Report what you found instead.
- Any of the spec's or implementation plan's cited evidence has changed in
  a way that affects the schema design or task ordering (not just a
  cosmetic drift) — this needs a human decision (patch the spec vs.
  re-brainstorm), not a unilateral edit under this plan.

## Maintenance notes

- If this currency check comes back clean, the natural next action is to
  dispatch the existing implementation plan via
  `superpowers:subagent-driven-development` (as the plan's own header
  specifies) — that is a separate, larger effort with its own review
  checkpoints, not something to fold into this spike.
- Plan 015 in this same directory (Menara→Kinara ownership handoff)
  explicitly depends on this module existing — do not start Plan 015's
  design work until Tim Kerja has actually landed in code, not just been
  confirmed current on paper.
