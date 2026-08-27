---
Title: Build the /orchestrate skill
Status: done
Blocked by: none
---

## What to build

`/implement` builds one ticket per fresh session, by design — but a multi-ticket batch still needs a human to notice each ticket close, `/clear`, and hand off the next one, every time, for the whole batch. Add `/orchestrate <spec-path> [#N #M ...]`: a skill that runs inside a live session and drives that loop itself. The orchestrator briefs itself on the spec, its tickets, and the repo's standing docs, distills a self-contained handoff packet per ticket, sizes and orders the batch, and — once confirmed — claims and hands each ticket to a Sonnet subagent that implements it end to end (its own `seed:start`, `/implement`, self-checked tests and lint, `seed:close`). Each subagent's own close-out already verifies spec fidelity before it's allowed to close, so tickets run straight through, one after another, with just a one-line progress note between them. Once every ticket in the run has closed, the orchestrator runs a single Standards-axis review over the whole batch and routes any finding through this repo's own findings rule — `/fix`, folded into the originating ticket's commit or spun into a new one — rather than reviewing ticket by ticket. It halts at a stop-gate rather than guessing past a real architectural decision, a ticket that can't close as written, an irreversible action, or a finding `/fix` can't resolve on its own. When the run ends — cleanly or at a stop-gate — it hands back one report: branch and commits, only the tickets that didn't cleanly close, a `/pr-summary` draft, and an `/explain` writeup covering how to test what was built, all in `/clean-english` prose.

## Background

Reached by hand-drafting an initial problem statement, then refining scope and design through a doc-coauthoring session on 2026-08-26.

The tedium this replaces: `docs/WORKFLOW.md`'s implement phase is deliberately one ticket, one fresh session — `/clear` between tickets, a fresh `seed:start` claim, so context stays inside the smart zone (see WORKFLOW.md's "Context handling"). That's correct per-ticket, but it makes a multi-ticket batch manually tedious: noticing a ticket closed, clearing, and handing off the next one by hand, every time, for the whole batch.

Key decisions and the reasoning behind them:

- **Considered and rejected: parallel multi-agent fan-out as the headline feature.** An earlier framing of this skill pitched it against `/wayfinder`'s sequential rule ("never resolve more than one ticket per session") as if the point were building several tickets at once. It isn't — real concurrency (`seed:start`/`seed:close` racing in one worktree) isn't safe, and true parallel work (e.g. independent research tickets) is left to the user to run by hand outside the orchestrator. The actual gap being closed is narrower and more useful: automating the sequential per-ticket session loop that currently needs a human to `/clear` and hand off by hand between every ticket.
- **Model split: subagents fixed, orchestrator inherited.** A skill has no mechanism to switch or check what model is running the session that invokes it, so only the subagent tier can actually be fixed: every subagent always runs as Sonnet, pinned explicitly through the `Agent` tool's `model` parameter. The orchestrator itself reasons as whatever model the user already started (or switched to) before invoking `/orchestrate` — not enforced, not self-checked, just inherited. (An earlier version of this decision called for the orchestrator to always reason as Fable; dropped once testing showed a skill can't actually enforce that.) The sizing table (Design §3) informs ordering and effort awareness, not model choice; there is no ticket a subagent handles as anything other than Sonnet.
- **Only the Standards axis gets orchestrator-level review — and only once, after the whole batch.** Spec-axis fidelity is already gated before a ticket can close: `/implement`'s own close-out ritual runs `/code-review`'s Spec axis and checks off only the acceptance-criteria boxes that report confirms, and `seed:close` refuses a terminal status while any box is unchecked (`ticket-closure/spec.md`). Re-running that per ticket would be pure duplication of a gate that already exists. Batching the Standards pass to the end of the run (Design §6) instead of after every ticket saves the cost of N separate reviews, and it can catch what no single ticket's diff would show on its own — drift or duplication across tickets.
- **Findings route through the existing `/fix` mechanism, not a bespoke one.** A Standards-axis finding at the end of a run is exactly the shape `docs/WORKFLOW.md`'s "findings during implementation" rule already covers — discovered after a ticket closed, on the same branch. Reusing `/fix` there instead of inventing an orchestrate-specific review-and-retry loop means one guardrail (root cause won't pin, needs a design decision) to reason about, not two.
- **Rejected: building this on `/wayfinder` instead of a new skill.** Wayfinder's "Plan, don't do" is a hard default: its tickets resolve decisions, not code, and an effort must explicitly override that in its Notes to carry execution into the map itself. Orchestrate needs the opposite — a batch of already-ticketed, already-decided work, built end to end.
- **Rejected: `/ask-matt` as the entry point.** Ask-matt is a stateless router: it points at the skill that fits and executes nothing itself. Orchestrate has to hold state across an entire ticket batch — claimed tickets, the sizing table, stop-gate history — which a stateless router structurally can't do.
- **Stop-gates over blind automation.** The automation in Design §5–§6 only pays off if it's safe to leave unattended for a whole batch; halting on real architectural ambiguity, a ticket that can't close as written, or a `/fix` guardrail giving up (Design §7) is what keeps the loop from guessing past a decision that was never its to make. Grounded against how other agent-loop designs handle stopping and escalation — see `.seed/issues/skills-to-grill/research/01-agent-stop-gates.md`.

## Design

### 1. Invocation

`/orchestrate <spec-path> [#N #M ...]` — run inside a normal Claude Code session, the same one the user is talking to. Only the subagent tier is a fixed model: every subagent it spawns runs as **Sonnet**. The orchestrator itself reasons as whatever model the invoking session is already running — a skill has no way to switch or check that, so it's inherited, not chosen or enforced. The orchestrator uses this session's own `Agent` tool (`subagent_type`, `model: "sonnet"`, `run_in_background: true`) to spawn subagents — no external process, no CLI subprocess, no separate harness, no worktree isolation: subagents build in the orchestrator's own worktree, not a separate one. Ships as `skills/orchestrate/SKILL.md`, following this repo's existing skill layout.

### 2. Self-briefing and per-ticket handoff packets

Before anything spawns, the orchestrator briefs itself: reads the spec, every ticket file under its `issues/` directory, and the standing docs (`CLAUDE.md`, `docs/agents/issue-tracker.md`, `docs/WORKFLOW.md`, `CONTEXT.md` and any relevant ADRs). From that reading it distills a **handoff packet** per ticket — not just the ticket path, but whatever the subagent needs to work effectively without re-deriving it: the relevant slice of the spec's reasoning, pointers to related tickets, any standing-doc context specific to that ticket's area. Subagents start cold — a fresh agent has no memory of this conversation — so the packet is what prevents each one from spending its own reasoning budget re-reading and re-inferring what the orchestrator already worked out.

This is also where scope gets validated: if any ticket named via `#N #M` (§8) is still blocked — its `Blocked by:` frontmatter names a ticket that isn't done yet — that trips the stop-gate (§7) right here, before the sizing table or confirmation gate are even shown.

### 3. Sizing and model-assignment table

Using that same reading, the orchestrator rates every ticket under the spec: a t-shirt size (S/M/L/XL/XXL) and a one-line reason — a short causal tag, not a scope summary. `crosscutting effort` or `basic scaffolding` are the right shape; a sentence describing what the ticket touches is not. Every subagent still runs as Sonnet per §1 — the table's real output is the size and the ordering, not a model choice. The table is shown to the user for review, discussion, and revision. Decided once, before any subagent spawns; never recalculated once the loop is running, even if a later ticket's actual effort turns out to differ from its rating.

### 4. Confirmation gate

Before spawning anything, the orchestrator asks: "Should I start the orchestration?" No ticket gets claimed before a yes.

### 5. The per-ticket loop

Always sequential, one ticket in flight at a time, in one worktree — never several tickets built concurrently (concurrent `seed:start`/`seed:close` calls can't safely share one worktree; see Background). No orchestrator review happens per ticket — that's batched to the end of the run (§6). For each ticket, in order:

1. Claim it (`seed:start`, run by the subagent as the first step of its own `/implement` flow — same as a manual `/implement` session already does).
2. The subagent builds against its handoff packet and the ticket's own acceptance criteria — the same implement phase a hand-run session would do: `/tdd` at the seams, `/code-review` for substantial work.
3. Before calling itself done, the subagent runs its own mini-review: tests pass, lint clean — the same checks this repo's hooks already enforce, verified explicitly rather than assumed.
4. The subagent closes (`seed:close`) — which only succeeds once `/implement`'s own close-out ritual has confirmed every acceptance-criteria box against a genuine `/code-review` Spec-axis read (`ticket-closure/spec.md`). A ticket that can't get there stays non-terminal; see §7.
5. The orchestrator posts one fixed-template progress line, no elaboration: `Ticket complete — #<N> <ticket title> <status>. Continuing with #<M> <next-ticket-slug>.` Then immediately moves to the next ticket — it claims itself via its own subagent's `seed:start` (step 1). No `/clear`, no manual reinvocation, no per-ticket review gate — this loop is the automation the skill exists to provide.

### 6. Final review and findings

Once every ticket named or reached in this run has closed, the orchestrator runs `/code-review`'s Standards axis once, over the whole batch's diff (fixed point: the branch's merge-base with trunk, the same convention `/implement`'s own automated invocation already uses — no interactive user to prompt for a diff range). One pass over the full batch instead of one per ticket, and it can catch what a single ticket's diff can't: drift or duplication across tickets.

`/code-review` never pins a model for the Standards/Spec sub-agents it spawns internally — they inherit whatever's running the session that invokes it. Run from here, both axes inherit the orchestrator's own reasoning model, whatever that is, not just this top-level call; the same skill, run from inside a subagent's own build (§5, step 2), inherits Sonnet instead. No extra plumbing — the split (Background) propagates through `/code-review`'s own spawn behavior for free.

Each finding goes to `/fix "<finding>"`, run on the branch exactly as this repo's own findings rule already describes (`docs/WORKFLOW.md`'s "findings during implementation" / "`/fix` runs this fork"): it infers the originating ticket from the newest `Ticket:` trailer, applies the counterfactual test, and either folds the fix into that ticket's own commit (a shortcoming of the ticket's delivery) or spins up a new ticket via `seed:new-issue` for anything that predates it — fixed now on the same branch with its own trailer, or left `ready-for-agent`. Nothing bespoke to orchestrate; it's the same mechanism a human would reach for post-close.

### 7. Stop-gate triggers

The run halts and hands control back to the user — rather than guessing past it — the moment any of these fire:

- A ticket's implementation needs a real architectural choice the spec and ticket don't settle between valid alternatives.
- A ticket's own close-out (§5, step 4) can't confirm its acceptance criteria — a requirement turned out ambiguous, or unsatisfiable as written — and so never reaches a terminal status.
- A `/fix` invocation against a final-review finding (§6) hits its own guardrail (root cause won't pin after two attempts, or the fix demands a design decision) — see `docs/WORKFLOW.md`'s `/fix` section.
- A ticket named via `#N #M` (§8) is still blocked per its own `Blocked by:` frontmatter — caught during self-briefing (§2), before anything spawns.
- **Irreversible or high-blast-radius actions, regardless of whether the ticket is otherwise correct** — rewriting shared git history, dropping or destructively altering data, editing CI/deployment config, or touching secrets. Not a judgment about the ticket's content; a ticket can be perfectly clear and still call for something a human should bless before it happens.

Every trigger surfaces the same brief halt report, no essay: **where we stand** (the ticket's issue number and title) and **what happened** (one or two sentences — which trigger fired, nothing more). The fuller narrative is what the completion report (§9) is for, on a clean run end; a halt just needs enough for the user to reorient and decide.

A halted ticket is left at its current, non-terminal `Status:` — never forced to `done`. **Resuming**: once the halt is addressed, re-invoking `/orchestrate` on the same spec (optionally naming the same ticket) picks up from the ticket's current status — there's no separate resume command.

### 8. Ticket scope and ordering

`#N #M ...` after the spec path scopes the run to just those tickets, processed in the order given — still one at a time, never concurrently. True parallel execution (e.g. running independent research tickets side by side) is left to the user to do by hand outside the orchestrator; it isn't a mode this skill provides.

### 9. Completion report

When the run ends — every ticket in it reached a terminal status and the final review (§6) is clear, or a stop-gate fired — the orchestrator hands back one report:

- Branch name and the commits made on it.
- Only the tickets that _didn't_ cleanly land at `Status: done` — left open, `ready-for-human`, `wontfix`, or halted at a stop-gate. Plain successful closes are counted, not listed one by one.
- A PR description, generated by invoking `/pr-summary` against the branch.
- A short explainer of the work, generated by invoking `/explain` on the branch, extended to cover how to exercise/test what was built (drawn from the batch's acceptance criteria, which are already written to be observable per `docs/WORKFLOW.md`).

Both generated sections are written following `/clean-english`'s prose rules. The orchestrator drafts this and stops — it does not push the branch or open the PR itself; that stays the user's call, same as the existing pipeline (`docs/WORKFLOW.md`, "PR now, or keep going?").

## Out of scope

- **True concurrent ticket execution.** `#N #M ...` (Design §8) scopes and orders a run; it never runs tickets side by side. Parallelizable work (independent research tickets, for example) stays something the user runs by hand, outside this skill.
- **Multi-worktree / multi-branch reconciliation.** A direct consequence of staying sequential in one worktree — nothing to merge back together.
- **Opening or pushing the PR.** The completion report (Design §9) drafts a PR description; opening and pushing stay explicit, user-driven steps, same as the rest of this pipeline (`docs/WORKFLOW.md`, "PR now, or keep going?").
- **Extending `/explain` with a native "how to test" section.** The orchestrator feeds it the batch's acceptance criteria as context instead (Design §9); `/explain`'s own structure is untouched.
- **Re-sizing or re-assigning tickets mid-run.** The sizing table (Design §3) is fixed once the loop starts; a ticket that turns out bigger or smaller than rated doesn't get re-triaged, it either finishes or hits a stop-gate.
- **Retrying past a stop-gate automatically.** A halted ticket stays halted until the user responds — no auto-retry, no silent fallback, matching `/fix`'s own "never guesses, never loops" guarantee.
- **Fanning out the grill or tickets phases.** This skill is implement-phase only — it builds tickets a spec already has, never grills an idea or cuts a spec into tickets itself.

## Acceptance criteria

- [x] `skills/orchestrate/SKILL.md` exists, implementing every Design subsection above (§1–§9)
- [x] `npm run format` and `npm run lint` pass
- [x] `npm run test:scripts` passes

## Comments

`skills/orchestrate/SKILL.md` was originally merged in 6bb620d without ever running `seed:start`/`seed:close` on this ticket — this closure formalizes that work retroactively, after a live test of the skill surfaced two real gaps against the original design:

- **The sizing table's "one-line reason" wasn't actually one line.** A live run produced paragraph-length scope summaries per ticket instead of short causal tags. Design §3 and the shipped skill now spell out the terse shape explicitly (`crosscutting effort`, `basic scaffolding`) and contrast it with what not to write.
- **The fixed "orchestrator reasons as Fable" requirement was unenforceable.** A skill is markdown loaded into whatever session invokes it — it has no mechanism to switch or verify the running model. Dropped from the design: only the subagent tier is genuinely fixed (always Sonnet, pinned via the `Agent` tool's `model` parameter); the orchestrator now inherits whatever model the invoking session is already running, undocumented and unchecked.

Both the ticket (Key decisions, Design §1/§3/§6) and `skills/orchestrate/SKILL.md` (§1/§3/§6) were updated to match.
