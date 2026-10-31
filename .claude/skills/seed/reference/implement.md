# /seed implement — work a Batch

A **Batch** is the Issues one worktree's branch carries to one PR (ADR 0012). This skill works one in this session: one start gate, then each Issue in dependency order, then one review over the whole diff, then land or stop.

The tracker and its ritual are documented in `.claude/skills/seed/docs/issue-tracker.md`.

## Invocation

`/seed implement` takes a spec path, one or more Issue paths, or `#N` numbers.

- **A spec path** works every open Issue under that spec.
- **Issue paths or `#N` numbers** work just those.

Either way the Issues run in dependency order from `Blocked by:` — the order `topologicalOrder` in `.claude/skills/seed/scripts/tracker/tracker.mjs` computes, blockers first, number as the tie-break. A single Issue is a Batch of one and gets the same gate, checks, and review.

Free text in the invocation is read for answers to the start gate, given ahead of time.

## Read once

Before the gate, read the spec in full, every Issue in the Batch, the ledger entries of Issues under the same spec that are already done (each Built section plus the later commits carrying its `Ticket:` trailer), the architecture document if present (resolve it using [Architecture document](../docs/instructions.md#architecture-document)), `CONTEXT.md` if present, and the ADRs that touch the area. Keep them: the Batch reads the spec once, not per Issue.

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
5. Tick every acceptance criterion the work satisfies, and write the Issue's `## Built` section in the format `.claude/skills/seed/docs/issue-tracker.md` gives: each file created with the convention it follows, the entry points and seams added, any Issue split off or added with its number, and any placement decision with its reason.
6. Weigh whether the Issue left a lesson worth keeping — costly, non-derivable, actionable, recurring. A repo-wide fact belongs in `CONTEXT.md`, a hard decision in an ADR, a granular trap or recipe in `/seed remember`.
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
- a `/seed fix` hits one of its own guardrails.

A new module inside the area is not a stop; the architecture document's conventions, if present, and the structural check govern it.

A stop is a brief report led by `🛑`: **where we stand** (the Issue's number and title), **what happened** (one or two sentences — which condition fired), and **recommended** — the one concrete move that would clear it. A halted Issue keeps its non-terminal status. Resuming is re-invoking `/seed implement` once the stop is addressed.

## Re-planning

A Batch may split one of its Issues or add a prerequisite without asking when the work is in scope — work that would not exist without the spec. Use `seed.mjs new-issue` with the next free number and `--blocks` naming the Issues it gates; when splitting, narrow the original Issue's acceptance criteria to what stays. Record each change in the discovering Issue's Built section and list it in the end report.

Anything that would exist without the spec is a finding, not re-planning: it needs the user's decision.

## Delegation

The main session builds, so what one Issue built informs the next. Delegate only noisy work — broad searches, large reads, wide mechanical changes — or a large self-contained Issue, and only where the host has subagents; otherwise do that work inline, in sequence. Give a delegated agent pointers, not prose: the Issue path, the resolved architecture document path or explicit absence, the Batch's one-sentence goal, and the earlier ledger entries (Built sections plus their later trailer commits). Run parallel work only in separate worktrees on disjoint areas. Pin no model; delegated agents inherit the session's.

## The Batch review

Once every Issue in the Batch is terminal, post `🔎 Batch review` and run `/seed review <merge-base> architecture` once over the whole diff, where `<merge-base>` is the branch's merge-base with the default branch. Leave the working tree alone while its axes run.

- Fix every **blocking** finding through `/seed fix`, one invocation per finding. A Correctness finding's reproducer is `/seed fix`'s failing test.
- Resolve every structural warning — by restructuring, or by an exemption with a reason in the structural check's configuration.
- List every **advisory** finding in the end report without acting on it.

The Batch cannot land while a blocking finding or a structural warning stands.

## Landing

A clean finish is every Issue terminal, no blocking finding left, no structural warning standing, and a clean working tree. On a clean finish, push the branch and open the PR only when the start gate said land, using the description from the end report. Otherwise stop with the branch local and the description drafted.

A halted Batch never pushes.

## The end report

Post `🏁 Batch complete` (or the `🛑` report on a halt), then:

- the branch and its commits;
- each Issue's outcome — plain `done` closes counted, anything else named;
- every Issue added or split by re-planning;
- the review's findings by axis and severity, and how each blocking one was fixed;
- out-of-scope findings collected for the user's decision;
- a PR description — what changed, why, and how it was verified, drawn from the Built sections — run through [clean-english](clean-english.md)'s rules.
