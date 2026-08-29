# Plan 016 (spike): Re-verify the unit-kerja tree-view spec against the kepala-satker-slot feature that landed on this exact branch, then hand off for execution

> **Executor instructions**: This is a design/spike plan — its deliverable
> is a currency check plus, if needed, a small targeted patch to one
> section of an already-detailed spec, not a UI implementation. Update the
> status row for this plan in `plans/improve-2026-08-26/README.md` when
> done.
>
> **Drift check (run first)**: `grep -n "formasiKepala\|TandaiSlotKepala\|TetapkanKepalaSatker" prisma/schema.prisma src/core/use-cases/unit-kerja/*.ts`
> — this MUST show matches on the current branch (confirmed present at
> commit `359791b`, the commit this whole audit ran against). If it does
> NOT show matches, the branch has changed significantly since this plan
> was written — re-derive the finding below from scratch rather than
> trusting this plan's specific claim.

## Status

- **Priority**: P3 (direction — maintainer's call on timing)
- **Effort**: S (this currency check) / M (the actual tree-view build,
  tracked separately, per the spec's own effort estimate)
- **Risk**: LOW (this plan is read-only investigation, at most a small
  targeted spec patch)
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `359791b`, 2026-08-26

## Why this matters

`docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md`
(818 lines, "Status: Disetujui, siap dieksekusi" — approved, ready to
execute) is a combined design-and-implementation-plan document for
replacing the near-non-functional flat `/unit-kerja` list with a
satker→jabatan→pegawai drill-down tree. It already includes a detailed
"Rencana implementasi per berkas" (implementation plan per file, §5) and
its own test/verification sections (§8, §9) — this is not a "needs a
design" gap the way Tim Kerja or the ABK usul-setujui workflow are; it's
close to execution-ready as a document.

**The specific thing that needs re-checking**: the spec's own §2 ("Dua
asumsi yang terbukti salah" — "two assumptions proven wrong") already
self-corrects one drift: the spec's worktree was based on `origin/main`
(`362a21c`), which predates the kepala-satker-slot feature
(`formasiKepalaId`, `TandaiSlotKepala`, `TetapkanKepalaSatker`, the
`PUT /api/v1/unit-kerja/[id]/{slot-kepala,kepala}` routes) — the spec
explicitly notes these "lahir di commit `359791b` pada branch
`feat/periode-perencanaan`" (were born in commit 359791b on branch
feat/periode-perencanaan) and were NOT present in the spec's own base
checkout. Its conclusion from that gap: keep the existing kepala-assignment
drawer (`PATCH /api/v1/unit-kerja/:id` with `{ kepalaId }`) as-is in the
new tree view, since removing it would remove a capability rather than
just defer it.

**Here is the catch**: this `/improve` audit ran against commit `359791b`
on branch `feat/periode-perencanaan` — the EXACT commit the spec names as
the one that introduces the slot-based kepala flow. In other words, the
codebase this spec will actually be executed against (this repo, right
now) is NEWER than the spec's own stated base and already HAS the feature
the spec's §2(a) says is missing. The spec's conclusion ("keep the old
drawer, don't touch it") was the right call for its own older base
checkout, but may not be the right call anymore now that the newer,
more-correct slot-based assignment flow (`TandaiSlotKepala`/
`TetapkanKepalaSatker`, which validates that the assigned pegawai is
actually filling the kepala slot before assignment — see
`tests/kepala-satker.test.ts`'s documented invariants) already exists
alongside the old generic-PATCH drawer. This plan's job is to have someone
re-decide, with full current information, whether the tree view should
surface the old drawer, the new slot-based flow, or both — not to silently
assume the spec's already-superseded conclusion still holds.

## Current state

- `docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md`
  §2(a) (full text, already read during this audit): documents that
  `formasiKepalaId`/`TandaiSlotKepala`/`TetapkanKepalaSatker`/the two new
  routes "lahir di commit `359791b`" and were absent from the spec's own
  worktree (based on `origin/main` @ `362a21c`) — confirmed by three greps
  the spec itself ran and recorded (all returning zero results in that
  older worktree). The spec's conclusion: "Satu-satunya jalur penetapan
  kepala di base ini adalah drawer... Menghapus drawer itu berarti
  menghilangkan kemampuan, bukan menundanya" (the only kepala-assignment
  path in that base is the drawer; removing it would remove a capability,
  not just defer it).
- This repo's actual current state (confirmed via the drift check above,
  and via this audit's own correctness-pass reads of
  `TandaiSlotKepala.ts`/`TetapkanKepalaSatker.ts` and
  `tests/kepala-satker.test.ts`/`tests/unit-kerja-kepala-routes.test.ts`):
  the slot-based flow exists, is well-tested, and — per
  `tests/unit-kerja-kepala-routes.test.ts`'s own stated purpose — the
  generic `PATCH /api/v1/unit-kerja/:id` route already **rejects**
  `kepalaId` in its body specifically so callers can't silently bypass the
  slot-based validation. This means the OLD drawer the spec says to
  preserve (`PATCH .../:id` with `{ kepalaId }`) may no longer even work —
  it may already 400 on the current branch, since the generic PATCH route
  was deliberately hardened to reject exactly that field.
- `docs/superpowers/specs/2026-08-24-unit-kerja-pohon-organisasi-design.md`
  §5 (implementation plan per file) — read this in full before deciding
  anything; it may already reference the old drawer's component/route in a
  way that needs updating if the decision above changes.
- `src/app/(dashboard)/(kepegawaian)/unit-kerja/kepala-edit-drawer.tsx` (or
  wherever the current kepala-assignment drawer component lives — confirm
  the exact path via `grep -rl "kepala-edit-drawer\|KepalaEditDrawer" src/`
  since the spec's cited path may itself have moved during the
  `refactor(routes): satukan modul kepegawaian ke route group` commit).

## Scope

**In scope** (what this plan produces):
- A confirmed answer to: does the OLD drawer (`PATCH .../:id` with
  `{ kepalaId }`) still function on the current branch, or does it now 400
  because of the hardening `tests/unit-kerja-kepala-routes.test.ts`
  documents? (Read the actual route + test to answer this definitively —
  don't guess.)
- A decision: should the tree view (per the spec's design) surface the
  OLD drawer, the NEW slot-based flow
  (`PUT .../slot-kepala` + `PUT .../kepala`), or both — and if the old
  drawer is now non-functional, a note that §5's implementation plan needs
  a small targeted update to reference the correct current flow instead.
- Either: (a) a small patch to the spec's §2 and §5 reflecting the
  corrected current-state finding, if the fix is a straightforward
  reference-swap, OR (b) a clear escalation noting the spec needs a fresh
  short brainstorming pass on this one point if the UI/UX implications are
  more than a reference swap (e.g. the slot-based flow has a different
  interaction model than a simple drawer).

**Out of scope** (do NOT do this under this plan):
- Do NOT build the tree view UI itself — that's the spec's §5 implementation
  plan's job, to be executed separately once this currency check clears it.
- Do NOT re-verify every other claim in this 818-line spec from scratch —
  it was written the same day as this audit and is otherwise presumed
  current; this plan's job is specifically the kepala-satker-slot drift
  identified above, not a full re-audit of the whole document.
- Do NOT change `kepala-edit-drawer.tsx`, the slot-kepala routes, or any
  other application code — if the old drawer needs to be removed or
  replaced as a result of this plan's finding, that's part of executing the
  (corrected) spec, not this currency-check plan.

## Steps

### Step 1: Confirm whether the old drawer still functions

Read the current `PATCH /api/v1/unit-kerja/[id]/route.ts` and
`tests/unit-kerja-kepala-routes.test.ts` in full. Confirm definitively:
does a `PATCH` with `{ kepalaId: "..." }` in the body succeed, get silently
ignored, or get rejected (400/`ValidationError`) on the current branch?

**Verify**: You can cite the exact file:line where this behavior is
enforced, and state which of the three outcomes actually happens today.

### Step 2: Locate the current drawer component

`grep -rl "kepala-edit-drawer\|KepalaEditDrawer" src/` — confirm the exact
current path (it may have moved since the spec was written, given the
`refactor(routes): satukan modul kepegawaian ke route group` commit
happened around the same timeframe). Read it to see what it currently
calls — the old generic `PATCH`, or has it already been updated to call
the new slot-based routes?

**Verify**: You know exactly what the current drawer component calls today.

### Step 3: Decide and act

Based on Steps 1-2's findings:
- **If the old drawer already calls the new slot-based routes** (i.e.
  someone already fixed this) — the spec's §2(a) concern is moot; note
  this in your report and mark the spec as still current on this point.
- **If the old drawer still calls the now-rejected generic PATCH** (i.e.
  it's actually broken today) — this is a real, separate finding: the
  existing `/unit-kerja` drawer is currently non-functional for kepala
  assignment. Report this clearly (it may warrant its own quick fix outside
  this direction-spike, since a currently-broken feature is a bug, not a
  direction question) — and update the tree-view spec's §5 to have the new
  tree view call the slot-based flow instead of replicating the broken
  drawer's approach.
- **If it's ambiguous or the UX implications of switching flows are
  non-trivial** — escalate: recommend a short, scoped
  `superpowers:brainstorming` pass on just this one interaction (how kepala
  assignment should work in the new tree view), rather than patching the
  818-line spec unilaterally.

**Verify**: One of the three outcomes above is reached and documented,
with file:line evidence for the claim.

## Done criteria

- [ ] Step 1's question (does the old drawer's PATCH still work) is
      answered with file:line evidence, not assumption
- [ ] Step 2's question (what does the current drawer component actually
      call) is answered with file:line evidence
- [ ] One of Step 3's three outcomes is reached and documented
- [ ] If the drawer is found to be currently broken, this is flagged
      clearly as a separate bug-severity finding (distinct from this
      direction plan's own scope) in the final report
- [ ] `plans/improve-2026-08-26/README.md` status row updated

## STOP conditions

Stop and report back (do not improvise) if:

- The drift check at the top of this plan fails (no matches for
  `formasiKepala`/`TandaiSlotKepala`/`TetapkanKepalaSatker`) — this would
  mean the branch has changed substantially since this plan was written;
  don't trust this plan's specific claim, re-derive from current code.
- Fixing the drawer (if found broken) turns out to require more than a
  reference swap (e.g. the slot-based flow needs different input data the
  old drawer's UI doesn't collect) — escalate to a brainstorming pass
  rather than attempting a UI redesign under this spike's scope.

## Maintenance notes

- This is a good example of why a "ready to execute" spec still needs a
  currency check immediately before execution, even when written the same
  day as the audit that surfaces it — the spec's own base branch and the
  actual execution branch can diverge within hours when work is landing
  quickly (as it clearly is in this repo's `feat/periode-perencanaan`
  branch, per the git log).
- If Step 3 finds the old drawer is broken, flag this to whoever triages
  this audit's bug-severity findings too — it's arguably higher priority
  as a currently-broken-feature bug than as a direction/spec-currency
  concern, even though it was discovered via this direction-spike plan.
