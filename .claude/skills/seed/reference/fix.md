# /seed fix — the gap between implement and done

`/seed fix "<verbose bug description>"` resolves **one defect** at its root cause and records it where [the findings fork](#the-findings-fork) says. A review's blocking candidate adds its reproducer block. A Batch review sends `/seed fix` only a finding whose fix changes behaviour, a Correctness finding among them; every other fix lands in the Batch's bulk commits ([implement](implement.md#the-batch-review)). Each further defect takes its own invocation. Never open a fresh grill → spec → tickets round or invent tracker machinery.

## 0 — Situate

Where the fix lives decides its commit in step 6:

- **Mid-ticket** — `seed.mjs start` bound this session to an open ticket in `.seed/.local/sessions.json`. A missing `.seed/.local/sessions.json` means no binding.
- **Post-close** — the ticket closed; the fix rides the branch before the PR merges.
- **No ticket** — route the bug as pre-existing in step 2.

## 1 — Investigate the root cause

- **A review's blocking candidate reproduces first.** Before routing or any receipt, add its proposed reproducer to the test file it names and run it. A pass means no bug: remove the added test, leaving the file otherwise as it was, report the finding as a false positive with the passing run as its reason, and end the invocation; the Batch review records the drop without halting. A failure matching the expected one is step 4's RED test.
- **Run the reproduction before theorizing.** Execute any failing command, test, or interaction the description names, and read the **complete** output, warnings and stderr included.
- Trace to `file:line`. For async, timing, or cross-cutting bugs that resist a targeted read, follow [diagnosing-bugs](diagnosing-bugs.md).
- Before touching anything, state: "Root cause: `<file>:<line>` — `<function>()` does X, should do Y. This causes the symptom because Z. Confidence: High|Medium."

Low confidence is a stop (see Guardrails).

## 2 — Route with the counterfactual

> **Would this problem still exist if this ticket had never been written?**

Size never decides the route. Decide, **announce the routing in one line** ("Root cause: … Counterfactual: pre-existing. Worth a receipt: yes → receipt, fixing now."), and proceed. Ask the user only when genuinely torn.

- **Caused by this ticket, mid-ticket** → fold into the ticket's work; `seed.mjs close` commits it. Open nothing.
- **Caused by this ticket, post-close** → own commit with the **originating ticket's** `Ticket:` trailer: the newest one in this branch's `git log`. Announce it before committing ("stamping this with `03-slug`"); on a multi-ticket branch that is the user's veto. Leave the ticket file untouched.
- **Pre-existing, worth a PR line** → `seed.mjs new-issue` receipt **first** (step 3), then fix and `seed.mjs close` it, or leave it `ready-for-agent` and stop.
- **Pre-existing, not worth a line** → fix it in a plain small commit. No ticket.

The invocation itself asks for a receipt for its one defect. Suggest an Issue for any other pre-existing finding, and create it only once the user agrees.

## 3 — Record first, when a receipt is due

Write the receipt before the fix:

```
seed.mjs new-issue <feature-slug> "<title>"
```

`<feature-slug>` must name an existing `.seed/issues/<feature-slug>/` directory: the feature whose area holds the bug, else the catch-all `fixes` (create `.seed/issues/fixes/spec.md` with a one-line description the first time). Never create a single-ticket feature per bug.

Fill `## What to build` from the investigation. Write **observable acceptance criteria from the reproduced symptom**, scoped to what the fix touches, e.g. "the regression test for X passes." Name the whole test command only when the fix should leave the whole suite green. `seed.mjs close` refuses an unchecked box.

To defer, set `Status: ready-for-agent`, summarize the root-cause findings in the body, and stop.

## 4 — Failing test (RED)

Write a test that reproduces the symptom against an **existing public entry point**, in an existing test file that covers it, held to [testing](testing.md). It must fail **with the reported symptom**; a pass means the root cause is wrong: return to step 1 and write no code.

A review's blocking candidate arrives with its RED test: the proposed reproducer step 1 added and saw fail. Confirm it still fails as expected; the finding stands as blocking.

## 5 — Fix at the source

Change the minimum at the root cause, not where the error surfaces. Every changed line traces to this defect. A broad new try/catch, a caller-side default for an upstream bad value, or an early return hiding bad state patches a symptom.

Run the reproducing test; it must pass. Skip format, lint, and the full suite: `seed.mjs gate` runs them in step 6.

## 6 — Verify and commit

Re-run the command, interaction, or scenario from the bug description to prove the **original symptom is gone at the level it was observed**. Say what you ran and what it showed.

Standalone, take the root-cause trace and weigh it against the [capture-worthiness test](remember.md#1--apply-the-capture-worthiness-test) before committing, and `/seed remember` it if it clears the bar.

Called from a Batch review, weigh nothing: write a `Trackbacks:` line in the commit body naming the finding and any wrong first attempt, and a `Lesson <id8> applied: <the evidence its Check names>` line for each lesson that changed what the fix did, a `Lesson <id8> wrong: <why>` line for each Shown lesson whose content was false for it, no line for one that did not fit it, and leave the verdict to the Batch's Lesson sweep ([implement](implement.md#the-lesson-sweep)). A receipt carries these in its `## Trackbacks` section instead.

Commit per the step-2 route; a receipt closes through `seed.mjs close <ticket path>`, which runs the gate itself. For any other commit, run `seed.mjs gate` in a call of its own first, read its output, then commit in the next call: the gate does not run at a commit, and a hook denies a `git commit` chained after any command but `git add` and the inspection commands.

A post-close commit joins that ticket's ledger entry ([the Built section](../docs/issue-tracker.md#the-built-section)), so its commit body states the fix in Built terms: each file it created with the convention it follows, and each entry point, seam, or rule it added or changed, or one line saying it changed none.

## Guardrails — stop instead of grinding

Stop when any of these holds:

1. **The root cause won't pin to `file:line`** with at least Medium confidence.
2. **Two fix attempts have failed.** Revert.
3. **The fix demands design decisions**: a new abstraction or public API, or a change to the pattern itself.
4. **The symptom won't reproduce** after two attempts for lack of inputs or steps. Ask the user for the trigger.

A stop on a **pre-existing bug** turns the investigation into a `seed.mjs new-issue` receipt, `Status: ready-for-agent`, or `needs-triage` naming the design question when trigger 3 fired. A stop on **the just-built work** reverts any half-fix, reports the findings, and recommends an escalation, usually `/seed grill`; the user decides.

Standalone, `/seed remember` the trace as a `dead-end` or `gotcha` when it is non-derivable and could recur. Called from a Batch review, weigh nothing: the stop goes back to the Batch review, which decides whether it halts ([implement](implement.md#the-batch-review)). The stop is a Trackback for the Lesson sweep.

Size never triggers a stop.

## The findings fork

Step 2's routes are the fork, and its rule lives in `.claude/rules/seedling.md` under "Findings during implementation": a finding this ticket caused is fixed here; a pre-existing one worth a PR line becomes an Issue once the user agrees, fixed now under its own trailer or left `ready-for-agent`; one not worth a line is fixed with no ticket.
