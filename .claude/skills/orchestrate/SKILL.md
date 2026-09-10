---
name: orchestrate
description: "Run a whole feature end to end, from a spec path or a bare idea, without manual hand-off between tickets."
argument-hint: "<spec-path | idea> [#N #M ...] [free text]"
disable-model-invocation: true
---

# /orchestrate — a whole feature, one session, no manual hand-off

`.seed/agents/docs/WORKFLOW.md`'s implement phase is deliberately one ticket, one fresh session: `seed:start` claims it, `/implement` builds it, `seed:close` verifies and commits it, then `/clear` before the next. That per-ticket freshness is correct — it's what keeps each session inside the smart zone — but it makes a multi-ticket batch tedious by hand: someone has to notice each close, clear, and hand off the next ticket, every time, for the whole batch. And getting to that batch at all takes its own round of planning first, when nothing is ticketed yet.

This skill runs both unattended, from whichever starting point the invocation gives it. Handed a spec path, it reads the spec and its tickets, sizes and orders the batch, and — once you confirm — claims and hands each ticket to a fresh subagent in turn. Handed a feature idea instead, it plans first: explore, spec draft, ticket split, each its own sub-agent, landing a spec and tickets on the default branch before falling into that same batch run. Either way there's one confirmation gate, not two, and one worktree, not a manual `git worktree add` first. It reviews the whole batch's Standards compliance once at the end rather than per ticket, because `/implement`'s own close-out already gates Spec fidelity per ticket (`ticket-closure/spec.md`) — re-running that per ticket would just duplicate a check that already ran. On a clean finish it lands the branch itself — clean worktree, pushed, PR opened from the description it already drafted — rather than handing back a draft and a manual last step. It stops and hands back control the moment something needs a human: a real design choice, a ticket that won't close, an irreversible action, or a `/fix` that can't resolve itself — each halt paired with a recommendation, not just a description of what's stuck.

## 1 — Invocation, mode, and models

`/orchestrate <spec-path | idea> [#N #M ...] [free text]` runs inside this same session — no external process, no CLI subprocess, no separate worktree. Every subagent it spawns builds in this session's own worktree.

**Argument shape picks the mode.** If the first argument resolves to an existing `spec.md` under `.seed/issues/` — passed directly, or as the feature directory it lives in — this is **batch mode**: read that spec and its tickets, unchanged from what this skill has always done. Anything else is **idea mode**: a feature idea as a sentence, with no spec or tickets yet. Idea mode runs the planning phases in `skills/orchestrate/references/planning.md` first — explore, spec draft, ticket split — then falls into the same batch flow below once a spec and its tickets are on disk. If a spec already exists for the idea's slug, planning resumes from wherever the artifacts already reach (see that reference file's resume check) — the same resume path both modes use.

This skill doesn't check whether that worktree's dependencies are installed before spawning a subagent — it can't fix its own environment on a subagent's behalf, and every harness-coupled skill already gets that check for free from `.claude/hooks/subagent-start.mjs` (`SubagentStart`, see `.seed/agents/docs/quality-gate-hooks.md`), which runs the same readiness check `SessionStart` runs at session start, at the one boundary `SessionStart` itself can't reach: each subagent spawn.

Only the subagent tier is a fixed model:

- **Every subagent runs as Sonnet**, regardless of a ticket's size rating or which phase spawned it (planning or build). Spawn it with the `Agent` tool: `model: "sonnet"`, `run_in_background: true`, and a `subagent_type` with full read/write/bash access. Only one is ever in flight — spawning `run_in_background: true` doesn't mean parallel work, it means this session waits for that one subagent's completion notification before deciding what happens next, rather than blocking synchronously on it.
- **This session reasons as whatever model it's already running.** A skill can't switch or check the model running the session that invokes it, so this is inherited, not chosen: self-briefing, sizing, and the final review get whatever reasoning the user's session already has. Prefer a capable model when you have the choice, but nothing here enforces or verifies it.

`#N #M ...` after the spec path scopes a batch-mode run to just those tickets, processed in the order given (meaningless in idea mode — there are no tickets yet to scope). Omit it to run every open ticket under the spec, in the tracker's own dependency order (blockers first, numeric as the tie-break) — the same order `topologicalOrder` in `.seed/scripts/lib/seed-tracker.mjs` computes for `INDEX.md`; read that function rather than re-deriving the ordering by hand.

Free text anywhere in the invocation is read for one override: a phrase like "no architecture review" turns off the final review's Architecture axis (§6) for this run, regardless of what the gate would otherwise decide. Anything else free-form is ignored — there's no other free-text behavior yet.

**Never run tickets concurrently.** `seed:start`/`seed:close` racing against the same worktree isn't safe, and that's the whole reason this loop is sequential rather than fanned out — see "Why sequential" below. If the user wants two independent tickets built at once, that's a call for two people running this skill in two separate worktrees by hand, not a mode this skill provides.

## 2 — Brief yourself, then build a handoff packet per ticket

Before spawning anything, read:

- The spec at `<spec-path>` (idea mode: the spec planning just wrote or resumed).
- Every ticket file under its `issues/` directory (all of them if no `#N #M` was given, just the named ones otherwise).
- The standing docs: `.claude/rules/seedling.md`, `.seed/agents/docs/issue-tracker.md`, `.seed/agents/docs/WORKFLOW.md`, `CONTEXT.md`, and any ADRs under `docs/adr/` that touch the tickets' area.

**Check scope before anything else.** If any ticket named via `#N #M` has a `Blocked by:` value that isn't yet done, that's a stop-gate (§7) — surface it here, before the sizing table or the confirmation gate, so the user isn't asked to confirm a run that can't proceed as scoped.

From that reading, distill a **handoff packet** per ticket — not just its file path, but what a subagent needs to work effectively without re-deriving it: the relevant slice of the spec's own reasoning behind that ticket, pointers to related tickets it should be aware of, any standing-doc context specific to that ticket's area, and this ticket's position in the run's ordering (what came before it, what's still ahead). It also carries the gate's decisions from §4 that no file holds: the autonomy dial for architectural stops (§7) and whether the final review will run the Architecture axis. A subagent starts cold with no memory of this session, so the packet is what keeps it from spending its own budget re-reading and re-inferring what you already worked out. Treat it the way you'd brief a colleague who just walked in: state what you're trying to accomplish and why, not just the ticket path. The packet never repeats what the spec's own `## Seams` and `## Placement` sections already say — `/implement` reads those itself.

## 3 — Size the batch

Using the same reading, rate every ticket under the spec: a t-shirt size (S/M/L/XL/XXL) and a one-line reason — a short causal tag, not a scope summary. `crosscutting effort` or `basic scaffolding` are the right shape; a sentence describing what the ticket touches is not. This informs ordering and sets expectations — it never changes which model builds the ticket; every subagent still runs as Sonnet per §1.

Decide the table once, before any subagent spawns, and never recompute it once the loop is running — a ticket that turns out bigger or smaller than rated finishes as rated or hits a stop-gate; it doesn't get re-triaged mid-run.

## 4 — The one gate

One checkpoint, whichever mode got here, showing the whole picture before anything is claimed:

- **What exploration found** — one paragraph, idea mode only (or a resumed run that included Phase 1 this session): what the feature touches in the codebase, which patterns it extends, what's greenfield.
- **The recommended approach**, in one sentence, when the spec states one.
- **The ticket table**, from §3: number, title, size, one-line reason.
- **The spec's `## Seams` and `## Placement` sections**, shown as written.
- **Open questions**, if any remain in the spec: the question, its recommended default, and that silence on it means that default — "go" alone is a complete answer.
- **The autonomy dial** for the three architectural triggers (§7): halt and brief, or self-amend the spec and continue. Default is halt; silence takes it.
- **Whether the final review will run the Architecture axis** (§6): `runs: feature completes` when this run would leave the spec with no open tickets, `skipped: N tickets remain` otherwise. The user can override either way in reply to this gate; the invocation's free text (§1) only ever overrides it off, never on — "no architecture review" is the one phrase it recognizes.
- **Anticipated stop-gates** — tickets that look like they'll hit a real architectural decision or irreversible action, called out by number.

Then ask: "🚦 Should I start the orchestration?" No ticket gets claimed before a yes.

A long run's transcript is otherwise a wall of text — the markers below (also §6, §7, §8) exist so a human scanning a finished run afterward can see where one phase or ticket ended and the next began, and which outcome each one landed on, without reading the prose.

## 5 — Worktree, then the per-ticket loop

**Ensure a worktree first.** If this session isn't already inside one, create one now under the repo's `claude/<slug>` convention — `EnterWorktree` inside Claude Code, or `git worktree add ../claude/<slug> -b claude/<slug>` otherwise — before claiming anything. Both modes need this equally: idea mode's planning phases commit straight to the default branch and don't require it, but the claim loop below does.

Always sequential, one ticket in flight, in this one worktree. No review happens per ticket here — that's batched to the end (§6). For each ticket, in order:

1. **Announce, then claim and build.** Post one fixed-template line before doing anything else: `▶️ Starting #<N> <ticket title> (<size>)` — the subagent's own build transcript follows immediately after, and without this line it carries no marker of which ticket it belongs to. Then the subagent runs `seed:start` on its ticket as the first step of its own `/implement` flow, and builds against its handoff packet and the ticket's own acceptance criteria: `/tdd` at the seams, `/code-review` for substantial work — the same implement phase a hand-run session would do. `/implement`'s own three architectural triggers (§7) still fire during this build; inside this run, the subagent resolves each one per the autonomy dial in its handoff packet instead of asking a user who isn't there.
2. **Self-check before calling it done.** Before the subagent tries to close, it verifies its own tests pass and lint is clean — the same checks this repo's hooks already enforce, confirmed explicitly rather than assumed.
3. **Close.** The subagent runs `seed:close`, which only succeeds once `/implement`'s own close-out has confirmed every acceptance-criteria box against a genuine `/code-review` Spec-axis read. A ticket that can't get there stays non-terminal — that's a stop-gate (§7), not a retry loop.
4. **Post one line, then continue.** Once the subagent reports back, post exactly one fixed-template progress line, no elaboration: `✅ #<N> <ticket title> — done. Continuing with #<M> <next-ticket-slug>.` — or, if `seed:close` landed on a terminal status other than `done` (`resolved`/`wontfix`/`superseded`), swap the leading marker for `⚠️` and that status in place of "done", template otherwise unchanged. Then immediately spawn the next ticket's subagent (back to step 1) — no `/clear`, no manual reinvocation, no per-ticket review gate. That automation is the reason this skill exists.

## 6 — One review at the end, findings through `/fix`

Lead with a fixed one-line header: `🔎 Final review`. Once every ticket named or reached in this run has closed, run `/code-review` once over the whole batch's diff — fixed point: this branch's merge-base with trunk, the same convention `/implement`'s own automated invocation already uses. One pass over the full batch catches what no single ticket's diff would show on its own — drift or duplication across tickets — for the cost of one review instead of N.

**Standards always runs.** Add the **Architecture axis** (`/code-review architecture`) only when this run leaves the spec with no open tickets — the feature can finally be seen whole, the same condition §4 projected at the gate — unless the gate or the invocation's free text (§1) turned it off. A follow-up run that later closes the tickets a partial run left open gets the axis then, over its own branch's diff; nothing here remembers that an earlier partial run skipped it.

`/code-review` never pins a model for the sub-agents it spawns internally; they inherit whatever's running the session that invokes it. Run from here, that's this session's own reasoning model, whatever it is — no extra plumbing needed, the split from §1 propagates through `/code-review`'s own spawn behavior for free. (The same skill, run from *inside* a subagent's own build in step 5.2 above, inherits Sonnet instead — that's expected, not a bug.)

Route each finding — Standards or Architecture — to `/fix "<finding>"`, run on the branch exactly as `.seed/agents/docs/WORKFLOW.md`'s findings rule already describes: it infers the originating ticket from the newest `Ticket:` trailer, applies the counterfactual test (would this exist if the ticket had never been written?), and either folds the fix into that ticket's own commit or spins up a new ticket via `seed:new-issue` for anything that predates it — fixed now on this branch with its own trailer, or left `ready-for-agent`. Nothing bespoke here; it's the same mechanism a human would reach for post-close.

A finding left `ready-for-agent` rather than fixed now doesn't just disappear into the tracker — note it for the completion report (§8) with a one-line recommendation: what it was and why it's worth doing before or after this PR merges, drawn from `/fix`'s own investigation rather than re-derived from scratch.

## 7 — Stop-gates: hand back control instead of guessing

Halt the run the moment any of these fire, rather than pushing past it:

- **A real design choice outside the three named triggers below.** A ticket's implementation needs a decision the spec and ticket don't settle between valid alternatives — a technical choice, not a placement one.
- **One of the three architectural triggers `/implement` names** (`skills/implement/SKILL.md`). Manually this is a question to the user; here, the autonomy dial set at the gate (§4) decides instead:
  - **Halt (default).** Treat it as a stop-gate, reported with the fuller shape below rather than the terse one every other trigger gets.
  - **Self-amend.** Edit the spec's `## Placement` or `## Seams` section to match, commit that amendment as part of the ticket's own work, and continue — no halt. Name the amendment (ticket, section, what changed) for the completion report (§8); nothing here is silent just because it didn't stop the run.
- **A ticket won't close.** Its own close-out (§5 step 3) can't confirm the acceptance criteria — a requirement turned out ambiguous or unsatisfiable as written — so it never reaches a terminal status.
- **A `/fix` guardrail fires.** A fix against a final-review finding (§6) hits its own stop condition — root cause won't pin after two attempts, or the fix demands a design decision (see `/fix`'s own guardrails).
- **A named ticket is blocked.** Caught during self-briefing (§2), before anything spawns.
- **An irreversible or high-blast-radius action**, regardless of whether the ticket is otherwise correct: rewriting shared git history, dropping or destructively altering data, editing CI/deployment config, or touching secrets. This isn't a judgement about the ticket's content — a ticket can be perfectly clear and still call for something a human should bless before it happens.

Every trigger but one gets the same brief halt report, no essay, leading with a fixed marker so it visually contrasts against the `✅`/`⚠️` lines above it in the transcript: `🛑` followed by **where we stand** (the ticket's number and title), **what happened** (one or two sentences — which trigger fired, nothing more), and **recommended** — one sentence naming the concrete move that would clear this specific halt (the acceptance-criteria change that would let the ticket close, the specific answer the design choice is waiting on, the escalation `/fix`'s own guardrails already named for a fix that couldn't land). A recommendation restates nothing the "what happened" line already said — it's the next action, not a rephrasing of the problem. Save the fuller narrative for the completion report (§8) on a clean run end; a halt just needs enough for the user to reorient and act.

**The one exception is a halted architectural trigger** — it needs enough for the user to actually judge the proposed amendment, not just reorient, so its `🛑` report carries the fuller shape in place of the one-liner: what's built so far, what remains, the proposed amendment to Home, Seams, or the module list, and what that amendment does to the tickets still ahead. The proposed amendment *is* this trigger's recommendation — it doesn't get a separate one bolted on.

A halted ticket stays at its current, non-terminal status — never forced to a closed state. **Resuming isn't a separate command:** once the halt is addressed, re-invoke `/orchestrate` on the same spec (optionally naming the same ticket), and it picks up from wherever that ticket's status already is.

## 8 — The completion report

Lead with a fixed one-line header: `🏁 Run complete`. When the run ends — every ticket in it reached a terminal status and the final review (§6) came back clean, or a stop-gate fired — hand back one report:

- Branch name and the commits made on it.
- Only the tickets that *didn't* cleanly land at done — left open, `ready-for-human`, `wontfix`, or halted at a stop-gate. Plain successful closes are counted, not listed one by one.
- Any open questions from §4 that were silently taken at their default — named, so nothing was decided invisibly.
- Any spec amendments a self-amend (§7) made — ticket, section, what changed.
- Any finding the final review deferred to a `ready-for-agent` ticket instead of fixing now (§6) — named, with the one-line recommendation `/fix` already produced for it.
- A PR description, generated by invoking `/pr-summary` against the branch.
- A short explainer of the work, generated by invoking `/explain` on the branch, extended to cover how to exercise or test what was built — draw that from the batch's acceptance criteria, which are already written to be observable.

Run both generated sections through `/clean-english`'s prose rules before presenting them.

**On a clean run end** — every ticket reached done or another accepted terminal status, and the final review (§6) has nothing left unresolved — finish the job instead of handing back a draft: confirm `git status` shows nothing outstanding (the loop's own closes plus any self-amend or `/fix` commit should already cover everything; an unexplained leftover diff is a surprise worth naming in the report, not something to commit blind), push the branch, and open the PR with `gh pr create` using the exact description just generated — reuse it verbatim rather than asking `/pr-summary` to write it twice. Report the PR URL as the last line.

**On a halted run** — a stop-gate fired before every ticket closed, or the final review left something genuinely unresolved — stop short of pushing or opening anything; the branch stays local, same as `.seed/agents/docs/WORKFLOW.md`'s "PR now, or keep going?" for any partial work. Opening a PR would invite review on a batch that isn't actually done. The `🛑` report (§7) already told the user what's outstanding and what's recommended for it; the completion report here just gathers that alongside everything else, it doesn't repeat it.

## Why sequential, not parallel

An earlier framing of this skill pitched it as parallel multi-agent fan-out. It isn't, for two reasons: concurrent `seed:start`/`seed:close` calls racing against one worktree isn't safe, and genuinely independent work (research tickets that don't touch the same files, say) is better run by hand in separate worktrees than folded into one skill's state. What this skill actually automates is narrower and more useful — the sequential claim → build → close loop that currently needs a human to `/clear` and hand off by hand between every ticket, plus the planning round that would otherwise need a whole separate skill to reach it.

That narrower scope also explains what this skill deliberately doesn't do: it doesn't re-size a ticket mid-run once §3's table is set, doesn't retry past a stop-gate on its own, and doesn't reconcile multiple worktrees (there's only ever one). Each of those would either duplicate a gate `/implement` or `/fix` already provides, or take a call that belongs to a human. Pushing the branch and opening the PR (§8) isn't in that list — on a clean finish there's no human call left to make, so leaving that as a manual step would just be the same tedious hand-off this skill exists to remove, one level up.
