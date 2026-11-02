---
Title: A Batch records Trackbacks and judges them once in a Lesson sweep
Status: done
Blocked by: none
---

## What to build

Agents rarely record a lesson unprompted. In a consumer Batch, three lessons surfaced (a `close`
failure after `git rm`, a wrong first fix of an API registration, a blocking review finding on
raw-body leak tests) and none was recorded until the user asked after the session. Asked why, the
agent named the close-out nudge in `/seed implement`: nothing checks its answer, it fires at one
point per Issue while the lessons came from failures, reviews and follow-up fixes elsewhere, and
whether a lesson recurs only became visible looking back over the whole Batch.

This Issue moves the judgment to the end of the Batch. During the Batch, the agent writes down
**Trackbacks** as facts; once, after the review, a **Lesson sweep** gives each one a verdict.
Both terms are defined in `CONTEXT.md`.

### Divergence from `agent-memory/spec.md`

This cites the spec's "Extension: write triggers" and departs from it in two places; the spec
stays untouched, and this Issue is the decision record.

- **The close-out nudge in `/seed implement` stops weighing.** The extension kept it as shipped
  and extended it with a recall clause (its Solution and user story 40). It now only records
  Trackbacks; the Lesson sweep is the one judgment point inside a Batch.
- **Capture-then-curate returns without its rejected costs.** The extension rejected it for "a
  second write surface to design, validate, gitignore, and ship — and a curate half that silently
  rots whenever a session ends without a close." Trackbacks live in committed Issue sections and
  commit bodies, which the Batch's ledger already reads, so there is no second surface; a halt
  lists them in front of the user, so the curate half cannot rot silently.

`/seed fix`'s two nudges stay as the extension placed them for a standalone run.

### Decisions

**What a Trackback is.** Exactly one of: a step that failed and needed a manual workaround; a
wrong first attempt (a test failing for an unexpected reason, a change that had to be
redesigned); a blocking review finding; a stop or halt. The list is closed on purpose: each entry
is a trace that the work cost more than planned, which is the first part of `/seed remember`'s
four-part test. Revisit the list only when a lesson turns up that none of the four would have
flagged.

**Where a Trackback is written.**

- In an Issue: a `## Trackbacks` section beside `## Built`, written only when a Trackback
  happened. Most Issues have none and carry no section. `close` checks nothing about it — a
  required section was rejected because it pushes agents to write something just to satisfy the
  rule.
- Step 6 of `/seed implement` becomes the instruction to write that section: list the Issue's
  Trackbacks as facts, with no weighing. An agent that already holds a clear, verified lesson may
  still run `/seed remember` on the spot, as the Skill description invites.
- When `close` fails partway through its git step, its failure message tells the agent to add the
  failure to the Issue's `## Trackbacks` before committing by hand.
- `/seed fix` called from the Batch review does not weigh a lesson. It writes a `Trackbacks:`
  line in its commit body naming the blocking finding and any wrong first attempt. A post-close
  commit is already part of its Issue's ledger entry, so a fresh session still reads it.

**The Lesson sweep.**

- Runs after the Batch review, before landing, and commits its writes in its own commit, so the
  lessons ride the Batch's PR and landing still finds a clean tree.
- Reads every `## Trackbacks` section of the Batch's Issues, every `Trackbacks:` line in the
  Batch's commits, and the halts. Then it asks the agent to add any Trackback it remembers but
  never wrote down, each marked `(recalled)`; recall lists facts only.
- Runs whatever the memory state. Each Trackback that passes the four-part test goes to one
  route: the memory log through `/seed remember` (only when memory is `active` or `local`),
  `CONTEXT.md` or an ADR, or a suggested Issue in the project's own tracker (created only once
  the user agrees, as the tracker's rules already require).
- Writes a `Lessons` section in the end report: one line per Trackback, `→ recorded as <route>`
  or `not recorded because <reason>`. A Batch with no Trackbacks says so in one line.

**Halts.** A halt adds itself to the halted Issue's `## Trackbacks`. The `🛑` report gains one
line listing the Batch's Trackbacks so far, without verdicts. The Lesson sweep runs when the
resumed Batch finishes, with every Trackback in view.

**Harness reports.** `harness-hardening/59` gives a project a harness-report route behind
`diagnostics.harnessReports`. Shipped text names only mechanisms that exist (ADR 0005), so the
sweep gains that route in whichever of the two Issues lands second.

**Out of scope.** Work outside a Batch, such as fixes the user asks for after the end report,
gets no sweep; `/seed fix`'s standalone nudges and the Skill description's "unprompted" line
remain its only prompts.

## Acceptance criteria

- [x] Step 6 of `/seed implement` asks only for the Issue's `## Trackbacks` section, written when a Trackback happened, names the four kinds, and keeps on-the-spot `/seed remember` open for a clear, verified lesson.
- [x] `seed.mjs close` neither requires nor checks `## Trackbacks`, and its partway-failure message tells the agent to add the failure to the Issue's `## Trackbacks` before committing by hand.
- [x] `/seed fix` called from the Batch review writes a `Trackbacks:` line in its commit body instead of weighing a lesson; a standalone `/seed fix` keeps both nudges unchanged.
- [x] `/seed implement` runs the Lesson sweep after the Batch review and before landing: it reads the Batch's `## Trackbacks` sections, `Trackbacks:` commit lines and halts, adds `(recalled)` Trackbacks, routes each one that passes the four-part test, and commits its writes in its own commit.
- [x] The end report carries a `Lessons` section with one verdict line per Trackback, or one line saying the Batch had none.
- [x] A halt adds itself to the halted Issue's `## Trackbacks`, and the `🛑` report lists the Batch's Trackbacks so far without verdicts.
- [x] The memory route is offered only when memory is `active` or `local`; the other routes work with memory off.
- [x] If `harness-hardening/59` is done, the sweep offers the harness-report route when `diagnostics.harnessReports` is on; otherwise this criterion is moved to 59.
- [x] A presence test fails when `/seed implement` no longer carries the Lesson sweep, anchored to its section the way the `/seed fix` guardrail test is.
- [x] The memory harness doc's "Writing" section and the tracker doc's close-out paragraph describe Trackbacks and the Lesson sweep instead of the close-out nudge in `/seed implement`.

## Built

- `scripts/lib/lesson-sweep-presence.test.mjs` — a Skill-text presence test beside `memory-nudge-presence.test.mjs` and `batch-review-presence.test.mjs`, each assertion anchored to the section an agent reads the rule in.
- Rule: `/seed implement` step 6 writes `## Trackbacks` after `## Built`, naming the four kinds; a halt adds itself there, and the `🛑` report gains a **Trackbacks so far** line. A halt in the Batch review, with every Issue closed, is listed in the report only, since a closed Issue is a record.
- Rule: a `## The Lesson sweep` section in `/seed implement`, between `## The Batch review` and `## Landing`, in four steps — gather, judge, route, commit. Landing requires the sweep done; the end report gains `Lessons`.
- Rule: `/seed fix` step 6, called from a Batch review, writes a `Trackbacks:` commit-body line instead of weighing; a receipt, whose commit `seed.mjs close` writes, carries the facts in its own `## Trackbacks` section. A guardrail stop in a Batch review is a halt, and so a Trackback.
- Entry point: `seed.mjs close`'s git-step failure message (`.claude/skills/seed/scripts/tracker/close/close.mjs`) tells the agent to add the failure to the ticket's `## Trackbacks`; `close-ritual.test.mjs` forces that path with a rejecting pre-commit hook.
- Moved the harness-report criterion to `harness-hardening/59`, which is not done, and rewrote 59's out-of-scope note, which still called the sweep unbuilt.
