---
Title: The .claude/skills mirror is stale relative to skills/
Status: wontfix
Blocked by: none
---

## What to build

Raised while closing out ticket `dist-distribution/09`: `npm run test:scripts` failed on
`scripts/lib/skills-mirror.test.mjs`'s `.claude/skills/ is an exact, up-to-date mirror of skills/`
assertion, and a direct `diff -rq skills .claude/skills` (before any changes in that session) also
showed real content differences (e.g. `skills/LICENSE` vs `.claude/skills/LICENSE`,
`skills/ask-matt/PHASE-BOUNDARIES.md` vs its mirror). That's a real, reproducible-at-the-time
failure, present on `master`'s tip (this branch had not diverged from `master` yet), independent of
and unrelated to ticket 09's own change.

Investigating to fix it (running `npm run skills:sync`, meant to diff and commit the result)
uncovered something that doesn't add up: after reverting the sync via `git checkout --
.claude/skills` and re-running `npm run skills:sync`, both `git diff` against `HEAD` and a raw
`diff -rq skills .claude/skills` came back empty — and a fresh `npm run test:scripts` passed
clean, mirror test included. A controlled follow-up (deliberately append a byte to
`.claude/skills/LICENSE`, confirm the mirror test correctly flags it as `stale`, then `git checkout
-- .claude/skills/LICENSE` and confirm the test passes again) proves both the test and `git
checkout` behave correctly in isolation. `git reflog` confirms `HEAD` never moved during the
session, ruling out a concurrent commit from another session.

Net result: the specific 98-file drift reported at the start of this investigation is not
reproducible against the current checkout by any of `git diff HEAD`, raw `diff -rq`, or a fresh
`npm run test:scripts` run. `HEAD`'s committed `.claude/skills/LICENSE` blob hash matches both the
working tree and `skills/LICENSE` exactly. There is nothing to change in the tracked tree right
now — committing a fresh `npm run skills:sync` output would be a genuine no-op diff.

Leaving this open as a record rather than quietly dropping it: if `npm run test:scripts` fails on
this mirror test again on a clean `master` checkout, that's the reproduction this investigation
couldn't pin down — worth another look with fresh eyes (possibly starting from a completely fresh
`git clone` rather than an existing worktree, to rule out anything specific to how this worktree
was provisioned).

## Acceptance criteria

N/A — closing `wontfix`. Investigated per the above; the reported drift does not reproduce against
the current tree by any check tried (git diff vs HEAD, raw filesystem diff, a fresh
`npm run test:scripts` run, and a controlled corrupt/restore test proving both the test and
`git checkout` work correctly). Nothing to change; reopens as a fresh ticket if it reproduces
again with a capturable "before" state.
