# /seed implement — work a Batch

A **Batch** is the Issues one worktree's branch carries to one PR: one start gate, each Issue in dependency order, one review over the whole diff, then land or stop. Tracker rules: `.claude/skills/seed/docs/issue-tracker.md`.

## Invocation

`/seed implement` takes a spec path (every open Issue under it), Issue paths, or `#N` numbers. The Issues run in dependency order from `Blocked by:`, as `topologicalOrder` in `.claude/skills/seed/scripts/tracker/tracker.mjs` computes it. A single Issue is a Batch of one. Free text in the invocation answers the start gate ahead of time.

## Read once

Before the gate, read the spec in full, every Issue in the Batch, the [ledger entries](../docs/issue-tracker.md#the-built-section) of the spec's done Issues, and the [architecture sources](../docs/architecture-document.md) that are present: the architecture document, `CONTEXT.md`, the ADRs that touch the area, and the nested instruction files of the folders the Batch will write in. Read them once per Batch.

With memory on, the session starts with the Lesson catalog. When it did not arrive — a Host without hooks — run `seed.mjs lesson`. Run `seed.mjs lesson <id8>` for each lesson whose catalog line fits the Batch.

Work in a worktree on its own branch; `seed.mjs start` refuses the main worktree.

## The start gate

Post one message before any code, then wait:

- **The Issue order** — number and title in dependency order, naming Issues already done or blocked from outside the Batch.
- **The spec's area and interface** — the part of the codebase the feature belongs to and the one or two things callers use, from the spec's Placement, with the architecture document's conventions that apply, if present.
- **The stop conditions** — the list below, calling out by Issue number any the Issues make likely.
- **Land or not** — whether to push and open the PR on a clean finish. The default is no.

A reply that only confirms ("go") takes every default. This is the only check-in until the Batch ends or stops.

## Each Issue

One claim at a time: never claim the next Issue before the current one is closed. Before claiming each Issue, read the ledger entries of the Issues closed before it. An Issue's ledger entry is its `## Built` section plus the later commits carrying its `Ticket:` trailer. For each Issue, in order:

1. Announce it: `▶️ Starting #<N> <title>`.
2. Claim it: `seed.mjs start <issue path>`.
3. Build it at the seams the spec names, following [testing](testing.md) and [code-comments](code-comments.md). Run single test files as you go; `seed.mjs close` runs the full gate.
4. Tick every acceptance criterion the work satisfies.
5. Write the `## Built` section in the format `.claude/skills/seed/docs/issue-tracker.md` gives. When a lesson changed what you did, add `Lesson <id8> applied: <the evidence its Check names>`; when a Shown lesson's content was false for this work, add `Lesson <id8> wrong: <why>`. A Shown lesson that did not fit the work needs no line.
6. Write a `## Trackbacks` section after `## Built`, one bullet per Trackback, listed as a fact without weighing it: a manual workaround, a wrong first attempt (an unexpected test failure, a redesign), a blocking review finding, or a stop or halt. An Issue without one carries no section. A clear, verified lesson may still go through `/seed remember` on the spot.
7. Close it: `seed.mjs close <issue path>`. Restructure now for any structural warning the Issue caused, or carry it to the review. A structural note marks a folder past its limit before the Batch: carry it to the end report as a suggested Issue that splits the folder.
8. Post `✅ #<N> <title> — done. Continuing with #<M> <next title>.`; for any other terminal status, swap `✅` for `⚠️` and name the status. No `/clear` between Issues.

When context runs long, re-invoke `/seed implement` with the same arguments in a fresh session on the same worktree; it resumes at the first open Issue.

A finding that would exist without the spec follows the findings rule in `.claude/rules/seedling.md`: collect it for the end report, or stop if it blocks the Batch.

## Stop conditions

Record every choice the spec or conventions settle in the Built section. Stop and report when:

- a design choice the spec and conventions leave open has more than one valid answer;
- a file would land outside the spec's area;
- a change would alter the interface or seams beyond the spec;
- an action is irreversible or high blast radius — rewriting shared history, destroying data, editing CI or deployment config, touching secrets, pushing when the gate did not say land;
- an out-of-scope finding blocks the Batch;
- a criterion is ambiguous or unsatisfiable, so an Issue cannot reach a terminal status;
- a `/seed fix` on a blocking finding hits one of its own guardrails.

A new module inside the area is not a stop; the architecture document's conventions, if present, and the structural check govern it.

Before reporting a halt, add it to the halted Issue's `## Trackbacks`. For a halt in the Batch review, with every Issue closed, list it in the `🛑` report only.

The `🛑` report gives **where we stand** (Issue number and title), **what happened** (the condition that fired), **recommended** (the one move that clears it), and **Trackbacks so far**, one line without verdicts. The halted Issue keeps its non-terminal status. Resume by re-invoking `/seed implement` once the stop is addressed; the Lesson sweep runs when the resumed Batch finishes.

## Re-planning

Split an Issue or add a prerequisite without asking when the work would not exist without the spec ([the rule](../docs/issue-tracker.md#does-this-need-a-ticket)): `seed.mjs new-issue` takes the next free number, `--blocks` names the Issues it gates. Record it in the discovering Issue's Built section and the end report. Anything else is a finding for the user.

Split a file or folder this Issue takes past its size limit inside this Issue, never in a new one: a session holds one claim, and `seed.mjs close` withholds every path dirty before its claim. When the crossing shows before coding, move first, then build: files grouped by sub-concern, no behaviour change, test assertions unchanged, only import paths moving. Built names the split, so the Batch review can confirm the move changed no behaviour. A split whose sub-concern or name the conventions leave open is a stop.

## Delegation

The main session builds. Delegate only noisy work — broad searches, large reads, wide mechanical changes — or a large self-contained Issue, and only where the host has subagents; otherwise do that work inline, in sequence. Pass pointers, not prose: the Issue path, each architecture source's resolved path or explicit absence, the Batch's one-sentence goal, and the earlier ledger entries. Run parallel work only in separate worktrees on disjoint areas. Pin no model.

## The Batch review

Once every Issue is terminal, post `🔎 Batch review` and run `/seed review <merge-base>` once over the whole diff, `<merge-base>` being the merge-base with the default branch. Leave the working tree alone while its axes run.

The gate runs when `seed.mjs close` runs and when a turn ends, never at a commit. Before each commit made outside `seed.mjs close` — a review fix, a `/seed fix` commit, the Lesson sweep's — run `seed.mjs gate` in a call of its own, read its output, then commit in the next call: a hook denies a `git commit` chained after any command but `git add` and the inspection commands.

Act on the [verdicts](review.md#verdicts) in this order. The route follows the fix, never the severity: a fix whose existing tests pass with their assertions unchanged changes no behaviour.

1. Fix every finding whose fix changes behaviour, blocking or advisory, through `/seed fix`, one invocation each. Every Correctness finding is one, and so is any fix that needs a test assertion changed. A Correctness candidate passes its reproducer to `/seed fix` as the failing test; a candidate whose reproducer passes is dropped as a false positive, never a halt. Each fix records a `Trackbacks:` line in its commit body ([fix](fix.md#6--verify-and-commit)).
2. Resolve every structural warning by restructuring or by an exemption with a reason in the structural check's configuration.
3. Apply every other **fix** verdict, blocking or advisory, in bulk: one plain commit per originating Issue, since a `Ticket:` trailer names one Issue. Each commit carries that Issue's `Ticket:` trailer and a body that lists every finding it fixes, in Built terms. A bulk commit writes no `Trackbacks:` line: the end report lists each finding with its verdict and commit, so the record stays and the Lesson sweep gets no Trackback from it. A blocking finding still has to be fixed before the Batch lands. A bulk commit that fails the gate is fixed in place; a finding whose fix needs an assertion changed leaves the commit and goes through `/seed fix`. Each commit follows `seed.mjs gate`; the review does not run again.
4. Turn a fix you cannot complete into an **ask** carrying what was found, and list its Trackback with the ask. Discard a plain fix that fails the gate twice, reverting it if committed; the rule applies to that finding's fix, never to the rest of its bulk commit. A `/seed fix` on an advisory finding that hits a [guardrail](fix.md#guardrails--stop-instead-of-grinding) has already ended.
5. Carry every **ask** to the end report and the PR description, and every **issue** verdict to the end report's out-of-scope findings.

## The Lesson sweep

Once you have applied the review's fix verdicts, post `🧭 Lesson sweep` and give every Trackback in the Batch one verdict.

1. **Gather.** Read every `## Trackbacks` section in the Batch's Issues and receipts, every `Trackbacks:` line in the commits since the merge-base, the Trackbacks of the Batch review's asks, and the Batch's halts. Add each unwritten Trackback you remember, marked `(recalled)`. With memory `active` or `local`, run `seed.mjs lessons`: it lists every live lesson with its short id, whatever feature recorded it. Also gather every `Lesson <id8> wrong:` line in the Batch's Issues and commits, and each lesson the `Lessons-shown:` trailers since the merge-base name that no `applied` line cites.
2. **Match.** A Trackback that matches a lesson is a **missed lesson**, never "not recorded because it duplicates a lesson". A `Lesson <id8> wrong:` line is a missed lesson too. Sharpen it with a `supersede` through `/seed remember` (step-3 shape, `supersedes` the full `id` the short id starts): rewrite the When when the agent missed the moment, or the Do and Check when it followed the lesson and still hit the pitfall. Tombstone a lesson that no longer holds anywhere. A lesson shown and not applied is a misfire, not a missed lesson: supersede it to narrow its `paths` when it reached a file it does not apply to. For a lesson marked `forked with <id8>`, supersede one with both sharpenings and tombstone the other. With memory off, skip this step.
3. **Judge.** Hold each unmatched Trackback to the [four-part test](remember.md#1--apply-the-capture-worthiness-test); the Trackback already shows its cost.
4. **Route.** Send each Trackback that passes to one home:
   - the memory log, through `/seed remember`, only when `.seed/memory/state.json` reads `active` or `local`. A lesson whose When names a file carries `paths`; when Match sharpens such a lesson without `paths`, its supersede adds them;
   - `CONTEXT.md` for a repo-wide fact, or an ADR for a hard decision;
   - a suggested Issue, written with `seed.mjs new-issue` only once the user agrees.

   The sweep runs whatever the memory state.

5. **Commit.** Commit the sweep's writes in one commit of their own. A sweep that wrote nothing commits nothing.

## Landing

A clean finish is every Issue terminal, no blocking finding or structural warning standing, the Lesson sweep done, and a clean working tree. Then push and open the PR with the end report's description only when the start gate said land, with an ask open as a draft (`gh pr create --draft`). Otherwise leave the branch local with the description drafted. A halted Batch never pushes.

## The end report

Post `🏁 Batch complete` (or the `🛑` report on a halt), then:

- the branch and its commits;
- each Issue's outcome — plain `done` closes counted, anything else named;
- every Issue added or split by re-planning;
- an `Axes:` line naming every review axis that ran and, when Architecture was skipped, the reason its decision line gives, and, when it ran over an Effort's range, that Effort and its fixed point;
- the review's findings, one line each — `<axis> · <severity> · <finding> → <verdict>: <commit | reason | question and recommendation | suggested Issue>` — with per-axis counts;
- out-of-scope findings for the user's decision, issue verdicts among them;
- `Lessons` — one line per Trackback: `→ recorded as <route>`, `not recorded because <reason>`, or `→ missed lesson <id8>: sharpened its <When | Do and Check>`, or one line saying the Batch had no Trackbacks; then one line naming the lessons applied in the Batch by short id, or none. On a halt, `Trackbacks so far` replaces `Lessons`;
- a PR description — what changed, why, and how it was verified, drawn from the Built sections, led by every open ask under its own heading, carrying the `Axes:` line — following [clean-english](clean-english.md).
