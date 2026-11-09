# /seed implement — work a Batch

A **Batch** is the Issues one worktree's branch carries to one PR (ADR 0016). This skill works one in this session: one start gate, then each Issue in dependency order, then one review over the whole diff, then land or stop.

The tracker and its ritual are documented in `.claude/skills/seed/docs/issue-tracker.md`.

## Invocation

`/seed implement` takes a spec path, one or more Issue paths, or `#N` numbers.

- **A spec path** works every open Issue under that spec.
- **Issue paths or `#N` numbers** work just those.

Either way the Issues run in dependency order from `Blocked by:` — the order `topologicalOrder` in `.claude/skills/seed/scripts/tracker/tracker.mjs` computes, blockers first, number as the tie-break. A single Issue is a Batch of one and gets the same gate, checks, and review.

Free text in the invocation is read for answers to the start gate, given ahead of time.

## Read once

Before the gate, read the spec in full, every Issue in the Batch, the ledger entries of Issues under the same spec that are already done (each Built section plus the later commits carrying its `Ticket:` trailer), the architecture document if present (resolve it using [Architecture document](../docs/instructions.md#architecture-document)), `CONTEXT.md` if present, and the ADRs that touch the area. Keep them: the Batch reads the spec once, not per Issue.

With memory on, the session starts with the Lesson catalog, one line per lesson. When it did not arrive — a Host without hooks — run `seed.mjs lesson` for it, and `seed.mjs lesson <id8>` for any lesson whose line fits the Batch.

The session must be in a worktree on its own branch; `seed:start` refuses the main worktree.

## The start gate

One message before any code, then wait. It shows:

- **The Issue order** — every Issue in scope with its number and title, in dependency order; Issues already done and Issues blocked by something outside the Batch are named as such.
- **The spec's area and interface** — the part of the codebase the feature belongs to and the one or two things callers use, from the spec's Placement, with the architecture document's conventions that apply, if present.
- **The stop conditions** — the list in "Stop conditions" below, plus any the Issues make likely, called out by number.
- **Land or not** — whether to push the branch and open the PR on a clean finish. The default is no.

A reply that only confirms ("go") takes every default. This is the only check-in until the Batch ends or stops.

## Each Issue

One claim at a time: `seed:start` refuses a second claim while the session's current Issue is open, so never claim the next Issue before the current one is closed. For each Issue, in order:

1. Announce it: `▶️ Starting #<N> <title>`.
2. Claim it: `seed.mjs start <issue path>`.
3. Build it at the seams the spec names, holding every test to [testing](testing.md). Run single test files as you go. Every code comment follows [code-comments](code-comments.md).
4. Run the gate before closing: the repo's format, lint, and test commands (`.claude/rules/` and `.claude/skills/seed/docs/quality-gate-hooks.md` name them).
5. Tick every acceptance criterion the work satisfies, and write the Issue's `## Built` section in the format `.claude/skills/seed/docs/issue-tracker.md` gives: each file created with the convention it follows, the entry points and seams added, any Issue split off or added with its number, and any placement decision with its reason. When a lesson changed what you did, add `Lesson <id8> applied: <the evidence its Check names>`, citing the short id the Lesson catalog printed beside it; when a Shown lesson's content was false for this work, add `Lesson <id8> wrong: <why>`. A Shown lesson that did not fit the work needs no line.
6. Write the Issue's `## Trackbacks` section, after `## Built`, when a Trackback happened while working it. A Trackback is one of four kinds: a step that failed and needed a manual workaround; a wrong first attempt, such as a test failing for an unexpected reason or a change that had to be redesigned; a blocking review finding; a stop or halt. List each as a fact, one bullet per Trackback, without weighing it: the [Lesson sweep](#the-lesson-sweep) judges them once, after the Batch review. An Issue without a Trackback carries no section. A clear, verified lesson may still go through `/seed remember` on the spot.
7. Close it: `seed.mjs close <issue path>`. Read the structural warnings it prints; restructure now if the Issue caused one, or carry it to the review.
8. Post one line and continue: `✅ #<N> <title> — done. Continuing with #<M> <next title>.` A close on another terminal status swaps `✅` for `⚠️` and names the status. No `/clear` between Issues.

An Issue's ledger entry is its `## Built` section plus the later commits carrying its `Ticket:` trailer — a closed Issue's Built section stays as it was at close, so a post-close `/seed fix` shows up only in those commits (`.claude/skills/seed/docs/issue-tracker.md`). Before claiming each Issue, read the ledger entries of the Issues closed before it. The entries, in close order, are the Batch's ledger. When the context runs long, continue in a fresh session on the same worktree: re-invoke `/seed implement` with the same arguments; it reads the ledger and resumes at the first open Issue.

A finding that would exist without the spec follows the findings rule in `.claude/rules/seedling.md`: collect it for the end report, or stop if it blocks the Batch.

## Stop conditions

The Batch records every choice the spec or the conventions settle in the Issue's Built section. It stops and reports instead when:

- a design choice the spec and conventions leave open has more than one valid answer;
- a file would land outside the spec's area;
- a change would alter the interface or seams beyond the spec;
- an action is irreversible or high blast radius — rewriting shared history, destroying data, editing CI or deployment config, touching secrets, pushing when the gate did not say land;
- an out-of-scope finding blocks the Batch;
- an Issue cannot reach a terminal status because a criterion is ambiguous or unsatisfiable as written;
- a `/seed fix` on a blocking finding hits one of its own guardrails.

A new module inside the area is not a stop; the architecture document's conventions, if present, and the structural check govern it.

A halt is a Trackback: before reporting, add it to the halted Issue's `## Trackbacks`. For a halt in the Batch review, with every Issue closed, list it in the `🛑` report only.

A stop is a brief report led by `🛑`: **where we stand** (the Issue's number and title), **what happened** (one or two sentences — which condition fired), **recommended** — the one concrete move that would clear it — and **Trackbacks so far**, one line listing the Batch's Trackbacks without verdicts. A halted Issue keeps its non-terminal status. Resuming is re-invoking `/seed implement` once the stop is addressed; the Lesson sweep runs when the resumed Batch finishes, with every Trackback in view.

## Re-planning

A Batch may split one of its Issues or add a prerequisite without asking when the work is in scope — work that would not exist without the spec. Use `seed.mjs new-issue` with the next free number and `--blocks` naming the Issues it gates; when splitting, narrow the original Issue's acceptance criteria to what stays. Record each change in the discovering Issue's Built section and list it in the end report.

Anything that would exist without the spec is a finding, not re-planning: it needs the user's decision.

## Delegation

The main session builds, so what one Issue built informs the next. Delegate only noisy work — broad searches, large reads, wide mechanical changes — or a large self-contained Issue, and only where the host has subagents; otherwise do that work inline, in sequence. Give a delegated agent pointers, not prose: the Issue path, the resolved architecture document path or explicit absence, the Batch's one-sentence goal, and the earlier ledger entries (Built sections plus their later trailer commits). Run parallel work only in separate worktrees on disjoint areas. Pin no model; delegated agents inherit the session's.

## The Batch review

Once every Issue in the Batch is terminal, post `🔎 Batch review` and run `/seed review <merge-base>` once over the whole diff, where `<merge-base>` is the branch's merge-base with the default branch. Add the `architecture` argument when the Batch holds two or more Issues; a single-Issue Batch runs Correctness and Standards only. Leave the working tree alone while its axes run.

The review gives every finding a verdict ([review](review.md#verdicts)). Act on them in this order:

1. Fix every **blocking** finding through `/seed fix`, one invocation per finding. A Correctness blocking candidate passes its reproducer block to `/seed fix`, which runs it as its failing test; a candidate whose reproducer passes is dropped as a false positive, never a halt. Each fix records its Trackbacks in a `Trackbacks:` line in its commit body instead of weighing a lesson ([fix](fix.md#6--verify-and-commit)).
2. Resolve every structural warning — by restructuring, or by an exemption with a reason in the structural check's configuration.
3. Apply every other **fix** verdict, one commit per finding. A fix that changes behaviour goes through `/seed fix`, its `Trackbacks:` line naming the finding whatever its severity. A fix that does not — the existing tests pass with their assertions unchanged — is its own commit with the originating Issue's `Ticket:` trailer and a body in Built terms, like any post-close fix ([fix](fix.md#6--verify-and-commit)); a fix that needs an assertion changed changes behaviour. The gate runs on every commit; the review does not run again.
4. Turn a fix you cannot complete into an **ask** carrying what was found, and list its Trackback with the ask. Discard a plain fix that fails the gate twice, reverting it if already committed. A `/seed fix` on an advisory finding that stops at a guardrail has already ended as its [guardrails](fix.md#guardrails--stop-instead-of-grinding) end a stop.
5. Carry every **ask** to the end report and the PR description, and every **issue** verdict to the end report's out-of-scope findings.

The Batch cannot land while a blocking finding or a structural warning stands.

## The Lesson sweep

Once you have applied the review's fix verdicts, post `🧭 Lesson sweep` and give every Trackback in the Batch one verdict. This is the Batch's one judgment point for lessons.

1. **Gather.** Read every `## Trackbacks` section in the Batch's Issues and in any receipt opened during it, every `Trackbacks:` line in the commits since the merge-base, the Trackbacks of the Batch review's asks, and the Batch's halts. Then add each Trackback you remember but never wrote down, marked `(recalled)`. Recall lists facts only. With memory `active` or `local`, run `seed.mjs lessons`: it lists every live lesson with its short id, since a lesson reaches an agent by its catalog line and its `paths`, whatever feature recorded it. `seed.mjs lessons <feature>` narrows the list to the lessons one feature recorded. Also gather every `Lesson <id8> wrong:` line in the Batch's Issues and in the commits since the merge-base, and each lesson the `Lessons-shown:` trailers since the merge-base name that no `applied` line in the Batch cites.
2. **Match.** Compare each Trackback with those lessons. A Trackback that matches one is a **missed lesson**: its When came up and its pitfall happened anyway. A matched Trackback is never "not recorded because it duplicates a lesson". A `Lesson <id8> wrong:` line is a missed lesson too: the lesson reached the agent, and its content was false for work it fits. Sharpen the lesson with a `supersede` through `/seed remember`, in its step-3 shape, its `supersedes` the full `id` of the log record whose id starts with the short id: rewrite the When when the agent did not recognize the moment, or the Do and Check when the agent followed the lesson and still hit the pitfall. Retract it with a `tombstone` instead when it no longer holds anywhere. A lesson shown and not applied is a misfire, not a missed lesson: with the same `supersede`, narrow its `paths` when it reached a file it does not apply to. With memory off, skip this step.
3. **Judge.** Hold each unmatched Trackback to `/seed remember`'s four-part test ([remember](remember.md#1--apply-the-capture-worthiness-test)). A Trackback already shows the work cost more than planned; the test decides whether the trace is non-derivable, actionable, and recurring.
4. **Route.** Send each Trackback that passes to one home:
   - the memory log, through `/seed remember`, only when `.seed/memory/state.json` reads `active` or `local`. A lesson whose When names a file carries `paths` ([remember](remember.md#writing-rules)); when Match sharpens a lesson that names a file and has no `paths`, its supersede adds them;
   - `CONTEXT.md` for a repo-wide fact, or an ADR for a hard decision;
   - a suggested Issue in the project's own tracker, written with `seed.mjs new-issue` only once the user agrees.

   The sweep runs whatever the memory state; with memory off, the other routes stay open.

5. **Commit.** Commit the sweep's writes in one commit of their own, so the lessons ride the Batch's PR and landing finds a clean tree. A sweep that wrote nothing commits nothing.

Each verdict becomes one line of the end report's `Lessons` section.

## Landing

A clean finish is every Issue terminal, no blocking finding left, no structural warning standing, the Lesson sweep done, and a clean working tree. On a clean finish, push the branch and open the PR only when the start gate said land, using the description from the end report. With an ask open, the PR opens as a draft (`gh pr create --draft`), so it cannot merge before the asks are answered. Otherwise stop with the branch local and the description drafted.

A halted Batch never pushes.

## The end report

Post `🏁 Batch complete` (or the `🛑` report on a halt), then:

- the branch and its commits;
- each Issue's outcome — plain `done` closes counted, anything else named;
- every Issue added or split by re-planning;
- the review's findings, one line each — `<axis> · <severity> · <finding> → <verdict>: <commit | reason | question and recommendation | suggested Issue>` — with the review's per-axis counts;
- out-of-scope findings collected for the user's decision, the review's issue verdicts among them;
- `Lessons` — one line per Trackback, `→ recorded as <route>`, `not recorded because <reason>`, or `→ missed lesson <id8>: sharpened its <When | Do and Check>`, or one line saying the Batch had no Trackbacks, then one line naming the lessons applied in the Batch, by short id, or saying none was. On a halt, `Trackbacks so far` replaces `Lessons`: the sweep has not run;
- a PR description — what changed, why, and how it was verified, drawn from the Built sections, led by every open ask under its own heading — run through [clean-english](clean-english.md)'s rules.
