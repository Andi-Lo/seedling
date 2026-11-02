---
Title: Every review finding gets a verdict, and a Batch applies the fixes
Status: ready-for-agent
Blocked by: none
---

## What to build

The whole spec in one slice: every user story and every Implementation Decision in `.seed/issues/review-verdicts/spec.md`, across `review.md`, `implement.md`, `spike.md`, and the one clause in `fix.md`, with the presence tests its Testing Decisions list. ADR 0013, ADR 0012's dated note, and **Finding** in `CONTEXT.md` were written during the grill and need no change.

Two existing presence tests pin sentences this slice edits around; keep both intact:

- `lesson-sweep-presence.test.mjs` asserts "Called from a Batch review, weigh nothing" in `fix.md`'s Guardrails. Change only the clause after it, about halting.
- The same test file asserts the `implement.md` Stop conditions sentence about listing a Batch-review halt "in the `🛑` report only". Narrowing the `/seed fix` stop condition to blocking Findings leaves it true.

## Acceptance criteria

- [ ] `review.md` asks each axis for a proposed change per finding, and its new step "Give every finding a verdict" — after the skeptic step, before the report — states the four verdicts and their payloads, the closed list of leave reasons with "not worth it" limited to baseline smells, the default of fix, the re-read, the unreproduced-suspicion rule, the leave skeptic for every caller, and the conflict check.
- [ ] `review.md`'s Severity no longer says advisory findings are never acted on, and its report gives every Finding its verdict, with Findings and verdicts counted per axis.
- [ ] `implement.md`'s Batch review applies every fix verdict before the Lesson sweep, one commit per Finding, routing on "existing tests pass with their assertions unchanged", and turns a fix that cannot be completed into an ask and a Trackback.
- [ ] `implement.md`'s `/seed fix` stop condition names blocking Findings only; landing with open asks opens a draft PR led by them; the end report gives one line per Finding with its verdict and outcome, and the PR description carries every ask.
- [ ] `fix.md`'s Guardrails send a Batch-review stop back to the Batch review to decide whether it halts; nothing else in `fix.md` changes.
- [ ] `spike.md`'s report lists leave and issue verdicts in place of advisory findings, and the Spike answers its asks in `## Decided without you`.
- [ ] The presence tests assert each rule above against its section, and `npm run test:scripts` passes.
