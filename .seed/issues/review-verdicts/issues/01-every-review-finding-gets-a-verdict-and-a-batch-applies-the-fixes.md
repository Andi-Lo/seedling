---
Title: Every review finding gets a verdict, and a Batch applies the fixes
Status: done
Blocked by: none
---

## What to build

The whole spec in one slice: every user story and every Implementation Decision in `.seed/issues/review-verdicts/spec.md`, across `review.md`, `implement.md`, `spike.md`, and the one clause in `fix.md`, with the presence tests its Testing Decisions list. ADR 0013, ADR 0012's dated note, and **Finding** in `CONTEXT.md` were written during the grill and need no change.

Two existing presence tests pin sentences this slice edits around; keep both intact:

- `lesson-sweep-presence.test.mjs` asserts "Called from a Batch review, weigh nothing" in `fix.md`'s Guardrails. Change only the clause after it, about halting.
- The same test file asserts the `implement.md` Stop conditions sentence about listing a Batch-review halt "in the `🛑` report only". Narrowing the `/seed fix` stop condition to blocking Findings leaves it true.

## Acceptance criteria

- [x] `review.md` asks each axis for a proposed change per finding, and its new step "Give every finding a verdict" — after the skeptic step, before the report — states the four verdicts and their payloads, the closed list of leave reasons with "not worth it" limited to baseline smells, the default of fix, the re-read, the unreproduced-suspicion rule, the leave skeptic for every caller, and the conflict check.
- [x] `review.md`'s Severity no longer says advisory findings are never acted on, and its report gives every Finding its verdict, with Findings and verdicts counted per axis.
- [x] `implement.md`'s Batch review applies every fix verdict before the Lesson sweep, one commit per Finding, routing on "existing tests pass with their assertions unchanged", and turns a fix that cannot be completed into an ask and a Trackback.
- [x] `implement.md`'s `/seed fix` stop condition names blocking Findings only; landing with open asks opens a draft PR led by them; the end report gives one line per Finding with its verdict and outcome, and the PR description carries every ask.
- [x] `fix.md`'s Guardrails send a Batch-review stop back to the Batch review to decide whether it halts; nothing else in `fix.md` changes.
- [x] `spike.md`'s report lists leave and issue verdicts in place of advisory findings, and the Spike answers its asks in `## Decided without you`.
- [x] The presence tests assert each rule above against its section, and `npm run test:scripts` passes.

## Built

- `.claude/skills/seed/reference/review.md` — new `## Verdicts` section after `## Severity`: the four verdicts and their payloads, the four leave reasons, the default of fix, and the unreproduced-suspicion rule. Step 5's shared closing line asks each axis for a proposed change. New step 7, "Give every finding a verdict": re-read, judge, one skeptic for all leaves, then the conflict check; it applies nothing. Aggregate moves to step 8 and gives each finding a `<severity> · <finding> → <verdict>: …` line, with per-axis verdict counts.
- `.claude/skills/seed/reference/implement.md` — The Batch review acts on verdicts in five ordered steps: blocking fixes, structural warnings, every other fix (behaviour-changing through `/seed fix`, behaviour-preserving as a trailer commit), failed fixes to asks, asks and issue verdicts to the report. The `/seed fix` stop condition names blocking findings; the Lesson sweep starts once fix verdicts are applied; Landing opens a draft PR with an ask open; the end report gives one verdict line per finding and leads the PR description with the asks.
- `.claude/skills/seed/reference/fix.md` — one Guardrails clause: a Batch-review stop goes back to the Batch review, which decides whether it halts.
- `.claude/skills/seed/reference/spike.md` — Run step 5 applies fix verdicts and routes each ask into `## Decided without you`; the report lists leave and issue verdicts.
- `README.md`, `.claude/skills/seed/reference/help.md` — each one-line summary of the Batch review names the verdicts and the applied fixes.
- `scripts/lib/batch-review-presence.test.mjs` — asserts the Verdicts section, the proposed-change line, the step order 6 → 7 → 8, the verdict step's parts, the Aggregate line format, and `fix.md`'s guardrail clause. `scripts/lib/implement-batch-presence.test.mjs` asserts the Batch review's verdict handling, the narrowed stop condition, the draft PR, and the end report. `scripts/lib/spike-presence.test.mjs` asserts the Spike's verdict handling.
- Interface: `/seed review <fixed-point> [architecture]` keeps its call shape.
- Placement decision: the verdict definitions sit in their own `## Verdicts` section beside `## Severity`, since both define a label every finding carries; step 7 holds only the procedure and points to it.
- Placement decision: `README.md` and `help.md` sit outside the spec's named area, but each summarised the review as fixing blocking findings only, which this Issue made incomplete.
