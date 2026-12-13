<!--
Source copy: ~/Projects/.github/pull_request_template.md (TESTING.md §8).
Repos copy this file to their own .github/. Fill every section. Write
"n/a" with a reason instead of deleting a section.
-->

## Summary

<!-- What changed and why, in two or three sentences. -->

## Linked issue

<!-- "Refs #N" for partial work, "Closes #N" only when the owner agreed. -->

## Changed surfaces

<!--
documentation | UI | behavior | persistence | authorization | migration | release
(TESTING.md §6). A mixed change is the union. Use these surfaces to select
scenarios within the active verification ladder, not to waive mandatory checks.
-->

## Scope breadth

<!--
quick | standard | complex | high-risk. Follow the current repo/workspace
verification minimum for that tier; explain any missing mandatory check.
-->

## Commands run

<!-- Each local command with its result: pass/fail counts, coverage numbers. -->

| Command | Result |
|---|---|
| <!-- e.g. `bun run check` or `uv run pytest` --> | <!-- e.g. 212 passed --> |

## Required CI

<!--
Name each required PR job (§8) and its result, or say it has not run.
Local targeted checks do not skip these jobs and do not change branch
protection (#64).
-->

## Negative or red proof

<!--
Red proof (bug fix): the test failing without the fix, with log or CI link.
Negative proof (new or changed gate): the gate failing on purpose, with
log or CI link (TESTING.md §0). A checker exit 1 on a fixture is not a
red CI job; say which one it is.
-->

## Verify evidence

<!--
Required verify drive, residual question, automated evidence, result, and
what remains unverified (TESTING.md §5d). Reuse drive evidence only for
the exact same source revision (including local diff), scope and environment,
with original artifacts available. Otherwise run the mandatory drive or report
the blocker. n/a cannot waive a tier's mandatory verification.
-->

## Screenshots (UI)

<!-- Before and after, for any visible UI change. -->

## Risk and rollback

<!-- What could break, who is affected, and how to undo it. -->

## Not verified

<!-- Everything you did not check, and why. "Nothing" needs a reason too. -->
