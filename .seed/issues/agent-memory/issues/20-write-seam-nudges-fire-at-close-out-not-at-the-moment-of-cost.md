---
Title: Write-seam nudges fire at close-out, not at the moment of cost
Status: needs-triage
Blocked by: 19
---

## What to build

The memory loop is asymmetric in the direction that starves it. **Reads are push**: `seed-start.mjs`
prints the feature digest unbidden, so no agent has to remember to look. **Writes are pull**: every
line in the log exists because a model volunteered to invoke `/remember`. Nothing appends
automatically — no hook, no `seed:close` step, no end-of-turn sweep. The guaranteed half of the loop
is the half that needs content; the optional half is the half that produces it.

Ticket 14 placed the two write nudges that exist:

- `skills/implement/SKILL.md` — weigh a lesson just before `seed:close`.
- `skills/fix/SKILL.md` — weigh a lesson after a root-cause trace.

Both fire **after the problem is solved**, and that is the design flaw. The cost of a lesson is felt
during the struggle; by close-out the struggle has resolved and the answer reads as obvious. The
agent is asked "was that expensive?" exactly when it no longer feels expensive — hindsight bias,
structural rather than a wording problem. Sharpening the nudge text cannot fix a nudge that fires at
the wrong time.

Coverage is thin on top of that. The two nudges sit on two paths; a long debugging session, a
`/grill-with-docs` round, or ad-hoc investigation passes no cue at all. The skill's `description`
field is the only catch-all, and it depends on the model spontaneously self-assessing mid-flow.

Meanwhile the moments where a session _knows_ it just paid for something record nothing. `/fix`'s
own guardrail stops are the clearest example — root cause won't pin to `file:line`, two fix attempts
failed, the symptom won't reproduce. Each is a defined, detectable point where the session has
demonstrably burned effort, and each currently ends by routing the work to a ticket without ever
asking whether the trace itself was worth keeping.

The design question this ticket has to settle: **what is the right trigger point for a memory
write, and how is it detected?** Candidate directions, none pre-selected:

- **Cost-moment cues** — add nudges at defined "we just paid for this" points (`/fix` guardrail
  stops, `/diagnosing-bugs` dead-ends), where the cost is still legible.
- **Capture-then-curate** — let the trigger be cheap and frequent, writing a provisional entry at
  the moment of struggle, with the four-part worthiness test applied later at close-out instead of
  at capture time. Changes the write path from one-shot to two-phase.
- **Broaden the seams** — keep close-out timing, add the missing paths (grill, diagnose, ad-hoc).
  Cheapest, but leaves the hindsight problem untouched.

Whatever lands must hold the line the feature already draws: `/remember` stays the single write
path, invoked by judgment and never unattended, and the log stays high-signal rather than a
transcript. A trigger that fires more often is only an improvement if the worthiness bar still
filters what it produces.

`Status:` is `needs-triage` because the trigger model is genuinely open — `/explore-spec` is
drafting a proposal against this ticket, and acceptance criteria can only be written once a
direction is chosen.

## Acceptance criteria

- [ ] TODO — filled in once the trigger model is settled and the ticket is re-triaged.
