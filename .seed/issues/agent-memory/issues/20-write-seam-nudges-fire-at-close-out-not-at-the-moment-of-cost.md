---
Title: Write-seam nudges fire at close-out, not at the moment of cost
Status: done
Blocked by: none
---

## What to build

The memory loop is asymmetric in the direction that starves it. **Reads are push**: `seed-start.mjs`
prints the feature digest unbidden, so no agent has to remember to look. **Writes are pull**: every
line in the log exists because a model volunteered to invoke `/remember`. The guaranteed half of the
loop is the half that needs content; the optional half is the half that produces it.

Ticket 14 placed the two write nudges that exist — `skills/implement/SKILL.md` (weigh a lesson just
before `seed:close`) and `skills/fix/SKILL.md` step 6 (weigh a lesson after a root-cause trace).
Both fire **after the problem is solved**, and that is the design flaw. The cost of a lesson is felt
during the struggle; by close-out the struggle has resolved and the answer reads as obvious. The
agent is asked "was that expensive?" exactly when it no longer feels expensive — hindsight bias,
structural rather than a wording problem.

Meanwhile the moments where a session _knows_ it just paid for something record nothing. `/fix`'s
own guardrail stops are the clearest example: each is a defined, already-detected point where effort
was demonstrably burned, and each currently ends by routing the work to a ticket without ever asking
whether the trace itself was worth keeping.

### Resolution

The trigger model was settled in `spec.md`'s "Extension: write triggers" (commit `f13fd06`), which
this ticket implements rather than re-opens. The design rule: **a memory-write nudge belongs wherever
a Skill already tells the agent to stop, abandon, or escalate — not only where it tells the agent it
is done.** Detection needs no new machinery; the Skill's own stop list is the detector. See that
section for the rejected alternatives (a struggle-detecting hook, capture-then-curate, broaden-the-
seams-only) and for why `/diagnosing-bugs` is deferred rather than included.

Two points the extension left open, settled by grilling on 2026-08-30:

**The nudge says nothing about `feature`.** The extension's "Feature stamping" decision predates
ticket 19 and assumed 19 would pick _either_ required-`feature` _or_ feature-less-as-global. It
landed as both: `feature` is required on lesson records, and `*` is reserved for repo-global. That
leaves `/fix` step 0's third position — "No ticket at all" — with a stop that has no ticket to stamp
from, and the extension's "no nudge is placed where neither is available" cannot be honoured by a
single unconditional sentence in a section all three positions share.

Resolved by leaving the rule where it already lives: `/remember`'s "Which feature?" section names
`post-close /fix` and ad-hoc work explicitly, and routes them to the area's slug or the `fixes`
catch-all. That section is loaded by the act of invoking `/remember`, so an agent cannot reach the
write path without reading it. Restating it in the nudge would duplicate a rule written in ticket 19,
and this repo's answer to two-places-must-agree is a parity test — disproportionate machinery for a
sentence that need not be duplicated. The `*`-as-fallback risk is closed at the point of decision
rather than at the nudge.

**The presence test must be section-anchored.** `/remember` already appears in
`skills/fix/SKILL.md` at the step 6 close-out nudge, so a file-wide "does `/fix` mention `/remember`"
assertion would still pass after the guardrail nudge was deleted — precisely the orphaning failure
the test exists to catch. The assertion has to scope to the `## Guardrails — stop instead of
grinding` section.

The agreed wording, for `/fix` immediately after the two "Where a stop lands" bullets:

> Either way, the trace may be worth more than the routing: weigh whether it is non-derivable and
> could recur, and `/remember` it as a `dead-end` or `gotcha` if so — a `recipe` or a corrective
> `mistake` needs a confirmed correction, which a stop does not have.

And for `/implement`, appended to ticket 14's existing sentence, which stays verbatim:

> If a stop earlier in this ticket already flagged something worth keeping, recall it now rather than
> re-deriving it.

## Acceptance criteria

- [x] `skills/fix/SKILL.md` carries the stop-point nudge in its "Where a stop lands" routing: one
      sentence, asking only the two criteria still open at a stop (non-derivable, recurring) and
      never whether the work was costly, naming `dead-end`/`gotcha` as the eligible types.
- [x] That nudge names no `.seed/` path, so `/fix`'s harness-coupling status is unchanged, and says
      nothing about which `feature` to stamp — `/remember`'s "Which feature?" stays the single home
      for that rule.
- [x] `skills/implement/SKILL.md` keeps ticket 14's sentence verbatim and gains the recall clause;
      `/fix` step 6's close-out nudge is unchanged. Confirmed by diff: the only change to
      `implement` is an appended clause, and `fix`'s diff touches nothing but the new paragraph.
- [x] A maintainer-only `node:test` under `scripts/lib/` asserts the nudge is present **within**
      `/fix`'s `## Guardrails — stop instead of grinding` section, not merely somewhere in the file —
      verified by removing the nudge sentence alone and watching it fail while `/remember` still
      appeared once in the file, which is exactly what a file-wide assertion would have missed.
- [x] That test is listed in `MANIFEST.exclude` with a reason, following the `*-parity.test.mjs`
      precedent: it asserts against seedling's own Skill text, which a consumer is free to edit.
      `manifest-coverage.test.mjs` passes with it there.
- [x] `npm run skills:sync` run — 101 files mirrored, so `.claude/skills/` carries both edits.
- [x] `docs/agents/memory.md`'s "Writing: `/remember`" section gains the trigger rule and the
      type-eligibility split; `docs/WORKFLOW.md`'s memory line notes that nudges sit at stops as well
      as at close-out.
- [x] `CONTEXT.md` checked rather than assumed — it already defines **Write-seam nudge** with
      **Close-out nudge** and **Stop-point nudge**, which cover everything this work introduced, so
      it needed no change.
- [x] `npm run lint`, `npm run test:scripts`, and the Skill-set contract check all pass.
