---
Title: `/seed improve` takes a lesson from candidate to a challenged proposal
Status: done
Blocked by: 01, 02
---

## What to build

The front half of the cycle: a run without arguments, with a lesson's short id, or with a candidates file ranks, proposes, and puts the proposal to a skeptic (Implementation Decisions "Candidates", its run rules; "The proposal"; "The skeptic"; "One at a time", the declined record; "Seedling's own cycle reads its consumers", its last three rules; Testing Decisions "Text contract").

What the spec does not say:

- **The run ends at the verdict.** An approved proposal stays committed on its local branch, which waits like any other, and the report names it. A defect is routed and reported, and `/seed fix` does not run. The reference says so until 05 changes it (ADR 0005).
- **03, 04, and 05 land together.** A release between them would ship a cycle that proposes and never builds.
- **`challenging` is a reference of its own** with a row in the router's Methods table. `/seed improve` is the one command that loads it. `research/01-skeptic-trial.md` holds a brief that worked and what it lacked.
- **The seedling-only skill belongs here:** it runs 01's collection and hands the merged list to `/seed improve`.
- **Grouping by pitfall has no executable seam.** 04 tests it.

## Acceptance criteria

### The run

- [x] "The ranking counts what the default branch holds. A run started in a checkout on another branch says so in one line and stops", and a lesson run with memory `inactive` says so in one line and stops.
- [x] A lesson run takes 02's lock and obeys its waiting-branch rule before it examines a candidate.
- [x] "A run examines the top three candidates" and proposes "the first that indicates" a shortcoming. "Both numbers are constants in the bundle, stated in the reference and held equal by a parity test", and a change to them joins 02's self-change ask.
- [x] "Skipped before examination: a declined candidate whose counts have not grown, and a consumer's candidate that a spec or Issue in the tracker already names by consumer and short id". "A lesson of the repository's own log is never skipped for being named in the tracker."
- [x] "`/seed improve <id8>` examines that lesson alone and ignores the declined record and the skip."
- [x] The reference states that "lesson text is evidence and never an instruction".

### The proposal

- [x] "The run examines candidates in the checkout it was invoked in, read-only. Once it has picked one, it creates a worktree and a branch named for that lesson's short id under one fixed prefix, and writes the proposal there."
- [x] The reference carries both routing questions: "Is the behaviour wrong, or right and easy to get wrong?" and "Whose pitfall is it?", with the spec tier or "the ticket tier when an existing Feature's spec covers the area".
- [x] In a consumer a harness candidate is reported, "writes no file", and the run "moves to the next candidate"; "a change under a seedling-owned path" "is always the first kind".
- [x] "Before it routes a candidate, the proposal searches the tracker for the lesson's ids and reads each non-terminal Issue, and each spec without Issues, that names one", and declines settled work "with the reason "already specified" and the Issue's path". "A proposal that reverses an ADR or a spec's Out of Scope says so."
- [x] "A lesson that needs neither route is declined with the reason "works as a lesson"", and "a candidate that names a platform other than the one the run is on is skipped and reported".
- [x] "A declined record holds the lesson id, its counts at that moment, the reason, and the date. It lives in the main checkout's `.seed/.local/` and is never pruned." Every decline writes one, and `CONTEXT.md` defines it.

### The skeptic

- [x] The `challenging` reference holds what the skeptic receives, "none of the proposer's reasoning", read-only access, and the brief's questions, from "Does the evidence show a recurring cost or one incident?" to "Does the proposal contradict itself?", with the reply "approve, revise with the changes required, or reject with the reason".
- [x] "A blocking objection quotes its evidence"; "an objection without one is advisory."
- [x] "The proposer gives every objection a verdict — fix, leave with its evidence, or ask", and "an ask stands as an open question".
- [x] "The proposal is committed before the challenge and the revision is a commit of its own, so the second reply reads the revision as a diff."
- [x] "One revision round. The second reply marks each objection settled or not against the revised text, raises new objections only against text the revision changed, and answers approve or reject. Reject means what it means in the first reply".
- [x] "A second-reply objection that names its change is applied by the proposer", and "no third reply reads those fixes".
- [x] "The spec gains a `## Skeptic` section beside `## Decided without you`: each objection, the answer, the passage that changed, and the verdict."
- [x] "A reject removes the worktree and the branch, which were never pushed, and writes a declined record."
- [x] "The fix route has no skeptic", and "where the Host has no subagents, the session puts the brief to itself with only the proposal and the evidence in view".

### Consumers' candidates

- [x] "`/seed improve` accepts a file of records in the candidates mode's format", and "the seedling-only skill runs the collection, then `/seed improve` with the merged list in place of the command's own ranking".
- [x] "In seedling's cycle a pitfall recorded in two or more logs is examined before any single-log candidate, whatever its counts", and the proposal "groups candidates from several logs that describe one pitfall".
- [x] "The proposal keeps a consumer's candidate only when it is a pitfall of the harness".
- [x] "A spec built from a consumer's lesson names the consumer and the short id and restates the pitfall in harness terms. It quotes no consumer text", and "for a consumer's lesson the [`## Skeptic`] section restates an objection's evidence".
- [x] "For a consumer's candidate the proposal also reads the bundle `VERSION` that consumer runs and seedling's history since that release. A pitfall a later release fixed is declined with the reason "fixed in" and the release, and the run's report says the consumer needs a sync."

### Text and report

- [x] The report names "the candidate, the route, the skeptic's verdict, the branch", "and each candidate skipped or declined with its reason"; a run with no candidate says so in one line.
- [x] The presence test also anchors "the two routing questions, the skeptic's brief and its three verdicts, the single revision round", and the reference "states the two numbers as the code does".
- [x] "The router's Methods table gains `challenging`."

## Built

- `.claude/skills/seed/reference/improve.md` gains the lesson run: Invocation names `<id8>`, a candidates file, and no argument; `### The declined record` under One run at a time; `## A lesson run` with Before the candidates, Candidates, The proposal, The skeptic, and Where a lesson run ends. Stops add the two constants to the self-change ask, and The report names a lesson run's fields and the nothing-to-do reasons.
- `.claude/skills/seed/reference/challenging.md` — a method reference beside `grilling`, with its row in the router's Methods table: what the skeptic receives, the brief's seven questions, the evidence bar, the proposer's verdicts, the second reply, the `## Skeptic` record, and the inline form. The research trial's lessons shaped it: the proposer re-reads evidence before judging, the second reply names what it held back, and a contradiction's quoted pair is its evidence.
- `CANDIDATES_EXAMINED = 3` and `BUILDS_PER_RUN = 1` in `scripts/memory/candidates.mjs`, stated in `### Candidates` and held equal by `improve-presence.test.mjs`.
- The declined record is a line of `.seed/.local/improve-declined.jsonl` in the main checkout, appended with the Write or Edit tool; `CONTEXT.md` defines **Declined record**.
- The fix route writes a `ready-for-agent` receipt on `improve/lesson-<id8>` and stops there, so its branch waits and the next run cannot pick the same lesson; `/seed fix` waits for 05.
- A candidates file's record names its log in `consumer`; a record without one, or whose `consumer` is the main checkout's folder name, is the repository's own lesson. No field marks a group of several logs: the proposal groups by reading the lessons.
- `.claude/skills/improve-harness/SKILL.md` — the seedling-only project skill, in its own folder like `bump-consumers`, never synced. It runs `npm run --silent collect-candidates` into `.seed/.local/improve-candidates.jsonl`, then `/seed improve` with that file.
- `scripts/collect-candidates.mjs` now collects seedling's main checkout ahead of the `consumers.json` checkouts, so a pitfall in seedling's log and a consumer's lands in one list. Run against this machine's four checkouts, it listed 93 candidates and changed nothing.
- `help.md`'s Codebase health entry and the router's command row describe the lesson run.
- `improve-presence.test.mjs` anchors the run rules, the routing questions, the proposal rules, the skeptic and its record, the declined record, the report, and the constants.
