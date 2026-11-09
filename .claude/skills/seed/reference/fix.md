# /seed fix — the gap between implement and done

Something that was just built doesn't behave as intended, or the work uncovered a problem nearby. `/seed fix` resolves **one defect per invocation** at its root cause and lands the recording where the findings fork (`.claude/rules/seedling.md`, and [the findings fork](#the-findings-fork) below) says it belongs — without a fresh grill → spec → tickets round and without inventing tracker machinery.

```
/seed fix "annotation persistence drops fields between save and reload"
/seed fix "off-by-one in pagination at boundary"
```

The argument is a verbose bug description. A review's blocking candidate adds its reproducer block. More defects means more invocations.

## 0 — Situate

Establish where on the branch this fix lives, because it decides where the commit lands later (step 6):

- **Mid-ticket** — this session is bound to an open ticket (`seed:start` recorded it in `.seed/.local/sessions.json`).
- **Post-close** — the ticket already closed; the fix rides the branch before the PR merges. `.seed/.local/sessions.json` missing entirely reads the same as no binding.
- **No ticket at all** — the bug isn't tied to any ticket, open or closed; it was just noticed. Route it as pre-existing in step 2 — there's nothing to run the counterfactual against but the ticket that isn't there.

## 1 — Investigate the root cause

- **A review's blocking candidate reproduces first.** Before routing or any receipt, add its proposed reproducer to the test file it names and run it. A pass means no bug: remove the added test, leaving the file otherwise as it was, report the finding as a false positive with the passing run as its reason, and end the invocation; the Batch review records the drop without halting. A failure matching the expected one is step 4's RED test, already written.
- **Run the reproduction before theorizing.** If the description names a failing command, test, or interaction, execute it first and read the **complete** output — warnings, stderr, and log lines above the failure often name the root cause outright, which is faster than tracing.
- Trace to `file:line`. For bugs that resist a targeted read — async, timing, cross-cutting — follow [diagnosing-bugs](diagnosing-bugs.md) instead of improvising.
- State the result in one sentence before touching anything: "Root cause: `<file>:<line>` — `<function>()` does X, should do Y. This causes the symptom because Z. Confidence: High|Medium."

Low confidence is a stop, not a license to guess — see Guardrails.

## 2 — Route with the counterfactual

> **Would this problem still exist if this ticket had never been written?**

The test is counterfactual, never size-based — a two-line fix and a two-day fix sort the same way. Decide, then **announce the routing in one line** ("Root cause: … Counterfactual: pre-existing. Worth a receipt: yes → new ticket, fixing now.") and proceed. Ask the user only when genuinely torn.

| Verdict                        | Position   | Recording                                                                                                                     |
| ------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Caused by this ticket          | mid-ticket | Fold into the ticket's work; `seed:close` commits it. Open nothing.                                                           |
| Caused by this ticket          | post-close | Own commit, stamped with the **originating ticket's** `Ticket:` trailer (below). Ticket file untouched — close stays one-way. |
| Pre-existing, worth a PR line  | either     | `seed:new-issue` receipt **first** (step 3), then fix and `seed:close` it — or leave it `ready-for-agent` and stop here.      |
| Pre-existing, not worth a line | either     | Just fix it. No ticket — a typo in a comment is not a finding.                                                                |

**Resolving the originating ticket post-close:** default to the newest `Ticket:` trailer in `git log` on this branch, and announce it before committing ("stamping this with `03-slug`"). On a multi-ticket branch the newest trailer can be the wrong ticket — the announcement is the user's veto point.

## 3 — Record first, when a receipt is due

The workflow's hard-won lesson: what fails in practice is the recording, not the fixing. So the ticket precedes the fix:

```
seed.mjs new-issue <feature-slug> "<title>"
```

`seed:new-issue` refuses a `<feature-slug>` with no [spec](spec.md) — and a `/seed fix` receipt rarely has a natural feature to belong to. Use the existing feature whose area the bug lives in when there is one; otherwise use the standing catch-all `fixes` (create `.seed/issues/fixes/spec.md` with a one-line description the first time it's needed). Don't invent a fresh single-ticket feature per bug — that scatters receipts instead of collecting them.

Fill `## What to build` from the investigation and write **observable acceptance criteria from the reproduced symptom** — scoped to what the fix actually touches, e.g. "the regression test for X passes." Don't reach for the full `npm run test:scripts` as a criterion unless the fix is expected to leave the whole suite green — an unrelated pre-existing failure elsewhere shouldn't block this box. Criteria written after the fix merely describe it; written before, they check it. `seed:close` will refuse an unchecked box, so make every box checkable.

Deferring instead of fixing? Set the receipt `Status: ready-for-agent`, summarize the root-cause findings in the body so the investigation isn't wasted, and stop.

## 4 — Failing test (RED)

No fix without a failing test that reproduces the symptom — a bugfix without one is a rubber-stamp. Write it against an **existing public entry point** (a test that only passes because the fix created its callee can't fail before the fix). Add to an existing test file covering that entry point rather than opening a new one. Hold it to [testing](testing.md). Run it; it must fail **with the reported symptom**. If it passes, the root cause is wrong — back to step 1, not forward to code.

A review's blocking candidate reaches this step with its RED test in place: the proposed reproducer step 1 added and saw fail. Confirm it still fails with the expected failure, and the finding stands as blocking.

## 5 — Fix at the source

Minimal change at the root cause — not where the error surfaces. Every changed line traces to this defect: no while-I'm-here cleanups, no bundled refactoring. Red flags that mean you're patching a symptom: a broad new try/catch around the failing call, a default swallowed in at the caller when the value is wrong upstream, an early return hiding bad state.

Run the reproducing test — it must pass. Formatting, lint, and the suite are hook-enforced; don't restate them here.

## 6 — Verify and commit

Prove the **original symptom is gone at the level it was observed** — re-run the command, interaction, or scenario from the bug description, not just the new unit test. Say what you ran and what it showed.

A root-cause trace is exactly the kind of dead-end or gotcha memory exists for — weigh the same #03 test before committing, and `/seed remember` it if it clears the bar.

Called from a Batch review, weigh nothing: write a `Trackbacks:` line in the commit body naming the blocking finding and any wrong first attempt, and a `Lesson <id8> applied: <the evidence its Check names>` line for each lesson that changed what the fix did, a `Lesson <id8> wrong: <why>` line for each Shown lesson whose content was false for it, no line for one that did not fit it, and leave the verdict to the Batch's Lesson sweep ([implement](implement.md#the-lesson-sweep)). A receipt's commit comes from `seed.mjs close`, so a receipt carries the same facts in its own `## Trackbacks` section.

Then commit per the step-2 route: mid-ticket folds (no separate commit); a post-close own-work fix gets its own commit with the originating ticket's trailer; a receipt closes through `seed.mjs close <ticket path>`; an escape-valve fix is a plain small commit.

A post-close commit is part of that ticket's ledger entry, because its `## Built` section stays as it was at close (`.claude/skills/seed/docs/issue-tracker.md`). So its commit body states what the fix changed in Built terms: each file it created with the convention it follows, and each entry point, seam, or rule it added or changed. A fix that changed none of these says so in one line.

## Guardrails — stop instead of grinding

`/seed fix` never fixes blind and never loops. Stop when any of these holds:

1. **Root cause won't pin to `file:line`** with at least Medium confidence after tracing.
2. **Two fix attempts have failed.** Revert; the third try is never the charm.
3. **The fix demands design decisions** — a new abstraction or public API, or changing the pattern itself rather than repairing along it.
4. **The symptom won't reproduce** after two attempts because inputs or steps are missing — ask the user for the trigger rather than fixing what you can't see.

Where a stop lands:

- **Pre-existing bug** → the investigation becomes a `seed:new-issue` ticket, `Status: ready-for-agent` — or `needs-triage` with the open design question named in the body when trigger 3 fired. Nothing is wasted; the tracker holds it.
- **Shortcoming of the just-built work** → revert any half-fix, report what the investigation found, and recommend the escalation — usually a `/seed grill` round on the affected design. The user decides.

Either way, the trace may be worth more than the routing: weigh whether it is non-derivable and could recur, and `/seed remember` it as a `dead-end` or `gotcha` if so — a `recipe` or a corrective `mistake` needs a confirmed correction, which a stop does not have. Called from a Batch review, weigh nothing: the stop goes back to the Batch review, which decides whether it halts ([implement](implement.md#the-batch-review)). The stop is a Trackback for the Lesson sweep.

These triggers guard tractability, not size. There is no line ceiling and no lane to bail to: the counterfactual already routed the recording, and a big-but-understood fix is still this skill's job.

## The findings fork

The part that otherwise gets re-argued every session.

Mid-ticket, something looks wrong — a bug in untouched code, a stale comment, a test passing by luck. Six questions compete: in scope, fix or defer, which commit, which branch, which PR, recorded where. One question answers them all:

> **Would this problem still exist if this ticket had never been written?**

```mermaid
flowchart TD
    F["something turns up"] --> Q{"would it exist if this<br/>ticket had never been written?"}
    Q -->|"No — I caused it"| A["fix it in this ticket<br/><i>open nothing</i>"]
    Q -->|"Yes — it predates me"| T{"worth a line in the<br/>PR description?"}
    T -->|no| Z["just fix it<br/><i>no ticket</i>"]
    T -->|yes| N["seed.mjs new-issue"]
    N --> P{"fix it now?"}
    P -->|yes| C["fix on this branch,<br/>seed.mjs close it<br/><i>own commit, own trailer</i>"]
    P -->|no| L["leave it ready-for-agent<br/><i>move on</i>"]
```

_The findings fork. The test is counterfactual, not size-based — a two-line fix and a two-day fix sort the same way._

**No — this ticket caused it.** A shortcoming of the delivery. Fix it here; that's ordinary code review. Open nothing.

**Yes — it predates the ticket.** Give it its own ticket, then choose freely: fix it now on the same branch and `seed.mjs close` it (own commit, own trailer), or leave it `ready-for-agent` and move on. Both are correct. This is the one case where a ticket is born on a branch — it merges into the tracker with the rest.

What fails in practice is the recording, not the fixing. So the ticket comes first, the fix-or-defer choice second.

**A receipt, not a cycle.** Two script calls on the branch the agent is already on: `seed.mjs new-issue` for the receipt, the fix, `seed.mjs close` for the stamp. Same branch, same PR, no review round, no fresh grill → spec → tickets loop.

**The escape valve.** Not worth a line in the PR description? Then it needs no ticket. A typo in a comment is not a finding.

**Never append to the ticket you're on.** A finding is not an amendment to what found it. Never to a closed one either — `seed.mjs close` enforces that.

### This command runs the fork

The fork above is a rule; `/seed fix "<bug description>"` is its executable form — one defect per invocation, invoked on the branch any time between implement and the PR's merge. It reproduces the symptom, pins the root cause, asks the counterfactual, writes the failing test, fixes at the source, proves the original symptom gone, and applies the recording above. Guardrails stop it — into a `ready-for-agent` receipt for a pre-existing bug, or a report-and-revert for a shortcoming of the just-built work — when the root cause won't pin, two attempts have failed, or the fix demands design decisions. It never guesses and never loops.

**The fork outlives the close.** Post-close, "fix it in this ticket" has no open ticket to fold into — and closing is one-way. The fix gets its **own commit stamped with the originating ticket's `Ticket:` trailer**: nothing says one commit per ticket, the closed ticket _is_ the reason the fix exists, and `git log` keeps answering "why does this code exist". The ticket file itself stays untouched. `/seed fix` infers the ticket from the newest trailer on the branch and announces it before committing — on a multi-ticket branch, that announcement is your veto point.

**The Batch review runs this fork too.** Its blocking findings go through `/seed fix` exactly as described above: same counterfactual test, same trailer convention. Two things differ: findings surface once, after every ticket in the Batch has closed, and each fix records a `Trackbacks:` line instead of weighing a lesson.
