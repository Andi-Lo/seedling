---
State: effort
---

## Problem Statement

The Batch review finds more than it acts on. `/seed review` labels every finding **blocking** or **advisory**, and only blocking findings — those with a reproducer, a quoted requirement, a quoted convention, or a quoted rule — move anything. Advisory findings are "listed and never acted on automatically" (`review.md`, Severity), and `/seed implement` lists them in the end report "without acting on" them.

Most findings land advisory: every baseline smell is advisory by rule, a Correctness suspicion without a reproducer is advisory, and a Spec or Architecture finding a skeptic refutes is demoted to advisory. So the bulk of what four review axes surface reaches the user as an unweighed list. The Batch has the context to judge each one and does not; the user, who lacks that context, has to re-read the code to decide. A real shortcoming that missed the evidence bar for blocking is dropped by default, and a review that mostly produces an ignorable list stops being worth its cost.

## Solution

Every **Finding** gets exactly one verdict before the review reports, and a Batch acts on it. Each axis attaches a proposed change to every Finding; the session running the review re-reads the code at each one and gives it a verdict:

- **fix** — with the concrete change;
- **leave, because …** — with a reason from a closed list, each carrying its own evidence;
- **ask** — a design choice the spec and the conventions leave open, with a recommended answer;
- **issue** — a pre-existing problem, suggested as an Issue through the findings fork.

The default verdict is **fix**. "Leave" carries the burden of proof, and one skeptic challenges every leave verdict at once.

A Batch applies every fix verdict before the Lesson sweep, one commit per Finding, so the PR carries the fixes. The end report shows one line per Finding with its verdict and outcome. When asks remain and the start gate said land, the PR opens as a draft with the asks at the top of its description. A standalone `/seed review` gives the same verdicts and applies nothing. A Spike applies the fixes and answers its own asks in `## Decided without you`.

## Approach

**Recommended:** A verdict step in `review.md`, acted on by `implement.md`'s Batch review.
**Why:** The rule lives in text in the one reference every review caller reads, so it holds in hook-less projects (ADR 0007) and covers standalone reviews and Spikes alike. It costs one more step and one skeptic per review, and fixes the Batch would otherwise skip now land in its PR.

#### Alternatives considered

- **Promote more findings to blocking** — a smell with a concrete fix, or a Correctness suspicion with a plausible trace, becomes blocking and goes through `/seed fix`. Trade-off: no new step, at the cost of a failing test forced onto renames, judgement calls turned into landing stops, and "blocking" no longer meaning "proven".
- **A committed review record** — the verdicts go into a file beside the Issues, and `seed.mjs` refuses to land while a finding lacks one. Trade-off: a mechanical guarantee, at the cost of a second tracker format (the shape ADR 0012 rejected for `progress.jsonl`) and a guarantee that holds only where the script runs (ADR 0007).
- **The user rules on each advisory** — the Batch stops after the review and asks. Trade-off: nothing applied without approval, at the cost of a stop in every Batch with a finding, against the start gate's one check-in and the unattended runs it exists for.

All three, plus proposing fixes without applying them and re-reviewing the fix commits, are recorded as rejected in ADR 0013.

## User Stories

1. As a user ending a Batch, I want every Finding to arrive with a verdict, so that I read decisions instead of raw observations.
2. As a user, I want a fix verdict to name the concrete change, so that I can judge it without re-reading the code.
3. As a user, I want the Batch to apply every fix verdict before it lands, so that a shortcoming the review found does not depend on me noticing it.
4. As a user, I want each fix in its own commit, linked from the end report, so that I can revert any single fix I disagree with.
5. As a user, I want each leave verdict to state its reason from a closed list with evidence, so that "leave" cannot be a silent shrug.
6. As a user, I want "not worth it" allowed only for baseline smells, so that a suspected bug, an unmet requirement, or a broken convention is never accepted on cost alone without my say.
7. As a user, I want one skeptic to challenge every leave verdict, so that the session that built the code is not the only judge of whether its own shortcomings matter.
8. As a user, I want a Finding that needs my design choice to reach me as an ask with a recommended answer, so that I can accept the default in one word.
9. As a user who said "land" at the start gate, I want a Batch with open asks to open a draft PR with the asks at the top, so that it cannot be merged before I answer them.
10. As a user, I want a pre-existing problem routed through the findings fork as a suggested Issue, so that it does not become scope creep in this Batch.
11. As a user, I want a suspected bug nobody could reproduce to reach me as an ask, so that "could not reproduce" is never read as "no bug".
12. As a user, I want the end report to show one line per Finding — its axis, severity, verdict, and outcome — so that nothing the review found goes missing between review and report.
13. As a user, I want the summary line to count Findings and verdicts per axis, so that a Finding without a verdict shows at a glance.
14. As a review axis, I want to attach a proposed change to each Finding, so that the change is written by the reader who just studied that hunk.
15. As the reviewing session, I want to re-read the code at each Finding before giving a verdict, so that false positives are dropped with a citation rather than fixed or listed.
16. As the reviewing session, I want to check fix verdicts against each other before any is applied, so that two conflicting fixes become one fix plus a superseded leave, or an ask, not a broken build.
17. As a Batch session, I want a behaviour-preserving fix to land as a plain commit with the originating Issue's trailer, so that a rename does not need a failing test.
18. As a Batch session, I want a behaviour-changing fix to go through `/seed fix`, so that it carries a failing test like every other behaviour change.
19. As a Batch session, I want a fix for an advisory Finding that cannot be completed to become an ask, so that an advisory Finding never halts an unattended run.
20. As a user running `/seed review` standalone, I want the same verdicts, skeptic included, so that a verdict means the same thing wherever it appears.
21. As a user judging a Spike, I want its fixes applied and its asks answered in `## Decided without you`, so that the Spike's report shows the review's effect, not a list.
22. As a maintainer, I want the verdict rules guarded by presence tests, so that a later rewrite of `review.md`, `implement.md`, `spike.md`, or `fix.md` cannot drop them silently.

## Seams

- **The text contract** — the existing presence tests: `scripts/lib/batch-review-presence.test.mjs` for `review.md`'s verdict step and `fix.md`'s guardrail clause, `scripts/lib/implement-batch-presence.test.mjs` for the Batch review, the stop conditions, landing, and the end report, and `scripts/lib/spike-presence.test.mjs` for the Spike report. No new seam.

## Placement

- **Area.** The Seed skill's review and Batch references in `.claude/skills/seed/reference/`: `review.md`, which gives the verdicts, and `implement.md` and `spike.md`, which act on them. `fix.md` changes by one clause in its guardrails; its workflow and its findings fork are untouched.
- **Interface.** `/seed review <fixed-point> [architecture]` keeps its call shape; its report gives every Finding a verdict. The Batch end report's review section changes shape.
- **Conventions it follows.** One file per Seed command or method, flat in `reference/` (ARCHITECTURE.md, `.seed/config.json`'s structure exemption). A rule is text in the reference an agent reads at the moment it acts (ADR 0007), guarded by a presence test anchored to its section.

## Implementation Decisions

### `review.md` — giving verdicts

- **Axes propose.** Every axis brief's shared closing line gains: attach a proposed change to each finding — the file, the hunk or symbol, and what changes, in one or two sentences. What each axis looks for is unchanged.
- **A new step, "Give every finding a verdict",** runs after "Challenge blocking candidates" and before the report. The session running the review gives the verdicts, re-reading the code at each Finding rather than judging from its one line.
- **Severity stays.** Blocking still means "cannot land until fixed, with evidence". The verdict is an independent label. A blocking Finding's verdict is always fix.
- **The four verdicts,** each with its payload:
  - **fix** — the proposed change, as the axis wrote it or as the session corrected it.
  - **leave, because** — one of: _false positive_ (cite the `file:line` that already handles it, or a passing test that targets it); _conflicts_ (quote the standard, ADR, or spec line the fix would break); _superseded_ (name the fix verdict that settles it); _not worth it_ (baseline smells only; name the cost concretely — the files or seams the fix would touch). Nothing else is a reason.
  - **ask** — the open design choice, the options, and a recommended answer.
  - **issue** — the counterfactual verdict ("pre-existing") and a suggested title, written with `seed.mjs new-issue` only once the user agrees, per the findings fork.
- **The default is fix.** A Finding the Batch caused, whose change stays inside the spec's area and interface, is fixed. A change that would trip one of `implement.md`'s stop conditions (a file outside the area, an interface change, an open design choice) is an ask instead.
- **An unreproduced Correctness suspicion is an ask by default,** carrying what was tried and a recommended next step. It is left as a false positive only with the citing `file:line` or a passing test that targets it, and fixed only when the session writes a failing reproducer itself, which `/seed fix` then adopts. "Could not reproduce" alone is not evidence.
- **One skeptic for all leave verdicts,** in every review, standalone included, briefed like step 6's skeptic: "Try to overturn each leave verdict. Read the Finding, its reason, and the code. Reply `stands` or `overturned` per Finding, with one sentence of reason." An overturned leave becomes fix, or ask when the skeptic's reason names a design choice. Where the host has no sub-agents, the session puts each leave to itself with only the Finding, its reason, and the brief in view.
- **The conflict check** runs over all fix verdicts once they are given: two fixes that touch the same hunk with different intents become one fix and one leave (_superseded_), or one ask.
- **The report** gives each Finding under its axis heading as `<severity> · <finding> → <verdict>: <proposed change | reason | question and recommendation | suggested Issue title>`, blocking first. The summary line counts Findings and verdicts per axis.
- **Standalone,** the review applies nothing; the user applies the fixes or asks the session to.

### `implement.md` — acting on verdicts

- **The Batch review** fixes blocking Findings through `/seed fix` as today, then applies every remaining fix verdict before the Lesson sweep, one commit per Finding:
  - a fix that changes behaviour goes through `/seed fix`;
  - a fix that does not — the existing tests pass with their assertions unchanged — is its own commit with the originating Issue's `Ticket:` trailer and a body in Built terms, as a post-close fix already is. A fix that needs an assertion changed is a behaviour change and goes through `/seed fix`.
- **No re-review.** The gate runs on every fix commit; the review does not run again.
- **A fix that cannot be completed:** a plain commit that fails the gate twice is reverted; a `/seed fix` on an advisory Finding that hits a guardrail ends as `/seed fix` already ends it. Either way the Finding becomes an ask carrying what was found, and the failure is a Trackback. The stop condition narrows to "a `/seed fix` on a blocking Finding hits one of its guardrails".
- **Issue verdicts** join the end report's out-of-scope findings for the user's decision, as today.
- **Landing.** With asks open and the start gate saying land, the PR opens as a draft (`gh pr create --draft`), its description led by the asks. With none, it opens as today.
- **The end report's review section** is one line per Finding: `<axis> · <severity> · <finding> → <verdict>: <commit SHA | reason | question and recommendation | suggested Issue>`, with the per-axis counts. The PR description carries every ask under its own heading.

### `fix.md` — one clause

- In Guardrails, "Called from a Batch review, weigh nothing: the stop halts the Batch" becomes "the stop goes back to the Batch review, which decides whether it halts". The rest of `fix.md` is unchanged.

### `spike.md`

- Fix verdicts are applied as in a Batch. Each ask is decided by the Spike and added to `## Decided without you`. The report lists the leave and issue verdicts in place of "the Batch review's advisory findings". A Spike still never pushes on its own, so the draft rule does not apply.

### Records

- ADR 0013 records the decision and its rejected options; ADR 0012 carries a dated note pointing to it. `CONTEXT.md` defines **Finding**. All three are written during the grill.

## Testing Decisions

The rules are prose an agent follows, so the tests are the repo's text-contract tests: each rule asserted against the section an agent reads it in, so a rewrite cannot drop it silently. Prior art: `batch-review-presence.test.mjs` asserts the Severity rules and the skeptic step this way; `lesson-sweep-presence.test.mjs` asserts one verdict per Trackback, the closest sibling of this rule.

New assertions:

- `review.md`: the verdict step exists after the skeptic step; it names the four verdicts, the closed list of leave reasons, "not worth it" limited to baseline smells, "default is fix", the re-read, the leave skeptic, the conflict check, and the unreproduced-suspicion rule; step 5's closing line asks each axis for a proposed change; Severity no longer says advisory findings are "never acted on".
- `implement.md`: the Batch review applies fix verdicts before the Lesson sweep, one commit per Finding, routing on "assertions unchanged"; it no longer lists advisory findings "without acting on" them; the stop condition names blocking Findings; landing opens a draft PR when asks remain; the end report gives one line per Finding and the PR description carries the asks.
- `fix.md`: the Guardrails section says the stop goes back to the Batch review.
- `spike.md`: the report lists leave verdicts, and asks go to `## Decided without you`.

## Out of Scope

- **The severity rules** — what makes a Finding blocking, and the evidence each axis needs.
- **What each axis looks for,** including the smell baseline. The briefs gain only the proposed-change line.
- **A re-review of the fix commits,** and any rule limiting a fix commit to the files its verdict named. The gate on each commit and the end report's Finding → commit links are the check.
- **A committed review record or a script check** that every Finding has a verdict.
- **Fixing pre-existing Findings in the Batch.** They follow the findings fork, as today.
- **`/seed fix`'s workflow,** beyond the one guardrail clause.

## Further Notes

- The user's memory log already holds this as a feedback rule ("triage each finding as fix or leave, because…"). Moving it into the references makes it hold for every session and every consumer project — ADR 0007's reasoning.
- Firmest: the placement (the review gives verdicts, the callers act on them) and the test approach, both following direct precedent (the skeptic step, the Lesson sweep's verdicts). Least proven: the "assertions unchanged" routing test and the draft-PR landing; both are new, and the first Batch to use them is worth watching.
