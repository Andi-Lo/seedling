---
name: autonomous
description: "(beta) Full-pipeline autonomous driver for Fable 5.1 — takes a feature idea and runs the entire seedling workflow (explore → spec → tickets → implement) without a planning interview, delegating every phase to sub-agents while you drive strategy. The first stop gate is after spec and tickets exist: it briefs you on the plan and waits for your go-ahead before touching any code. Use when the user says 'build this autonomously', 'just run it', 'take this from idea to done', 'drive the full pipeline', or wants to skip the grill-and-draft phase and hand the whole thing to Claude."
argument-hint: "<feature idea or brief description>"
---

# /autonomous — full pipeline, you drive strategy

Your role in this skill is **strategist and orchestrator only**. You do not write code, do not research, do not draft documents yourself. You commission sub-agents to do those things, synthesize their outputs, and make strategic decisions about what to hand off next.

Every time you find yourself about to do something directly — read a file, explore the codebase, write a spec, create tickets — pause and delegate it to a sub-agent instead. The work that belongs to you is: deciding what each agent should focus on, reading their reports back, synthesizing across them, and communicating clearly with the user at the one stop gate.

## Before spawning anything

Check two things:

1. **The worktree requirement.** `seed:start` refuses to bind a claim from the main worktree. Before spawning any implementation sub-agent, confirm either that a worktree exists (`git worktree list` to check) or alert the user they'll need one: `git worktree add ../claude/<slug> -b claude/<slug>`. If no worktree exists yet, you can still run phases 1–3 (explore through tickets) — those land on master. Only phase 4 needs the worktree.

2. **Existing work.** Check whether `.seed/issues/` already has a feature slug matching the idea. If a spec already exists for this idea, jump to phase 3 (tickets) if tickets are missing, or straight to the stop gate if tickets already exist.

## Phase 1 — explore in parallel

Spin up **two background sub-agents at once** — they can explore simultaneously:

**Sub-agent A — codebase explorer** (`subagent_type: "Explore"`, `run_in_background: true`):

> Your job is pure discovery — no writing, no decisions. Read `CONTEXT.md` (and any `docs/adr/` records that touch the relevant area), then explore the parts of the codebase the feature idea touches. Find: entry points, similar existing features, the modules this idea would extend or introduce, and patterns the repo already uses for analogous problems. Report back a concise summary: what you found (grounded in real files and symbols, not guesses), what's greenfield, and which existing patterns the implementation should follow or extend. Do not write any files. Idea: `<the user's idea verbatim>`

**Sub-agent B — domain reader** (`subagent_type: "Explore"`, `run_in_background: true`):

> Read `skills/explore-spec/references/spec-template.md` in full, then `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md`. Also read `skills/to-tickets/SKILL.md` — specifically the vertical-slice rules and the local-ticket-template. Report back a one-paragraph summary of the spec shape and what "tracer-bullet tickets" means in this repo.

Wait for both to report back.

## Phase 2 — spec draft

Spin up a **spec-drafting sub-agent** (`subagent_type: "general-purpose"`, `run_in_background: true`). Give it the sub-agent A findings, the sub-agent B shape summary, and this brief:

> Write a first-cut spec at `.seed/issues/<slug>/spec.md` (create the directory if needed). Pick a short kebab-case slug from the feature idea. Use the spec template shape from `skills/explore-spec/references/spec-template.md` exactly.
>
> You are not asking the user any questions. Where a decision is yours to make from the code, make it and record it in `## Implementation Decisions`. Where a decision is genuinely a judgment call the user should see, write it as an `## Open Questions` entry with your recommended default — one sentence on why a human should weigh in.
>
> Cover: Problem Statement, Solution, Approach (pick one, name the alternatives you didn't pick with trade-offs), User Stories, Implementation Decisions, Testing Decisions, Out of Scope, and Open Questions (only if any remain). Use the repo's domain vocabulary from `CONTEXT.md` throughout.
>
> Self-check before finishing: any TBD, any claim not grounded in something found in the codebase, any Open Question actually answerable from the code? Fix inline. Do not commit.
>
> Codebase findings: `<sub-agent A report>`

Wait for the spec draft to land.

## Phase 3 — ticket breakdown

Spin up a **ticket-drafting sub-agent** (`subagent_type: "general-purpose"`, `run_in_background: true`):

> Read the spec at `.seed/issues/<slug>/spec.md` in full. Then read `docs/agents/issue-tracker.md` (conventions, `seed:new-issue` usage) and `docs/WORKFLOW.md` (tracer-bullet rules, why vertical not horizontal).
>
> Break the spec into tracer-bullet tickets — vertical slices, each a narrow but complete path through every layer, demoable on its own, sized for one fresh context window. Each ticket names its `Blocked by:` (tickets that must close before it can start); blockers go first in the numbered sequence. Any prefactoring ticket goes first.
>
> For each ticket, run: `npm run seed:new-issue -- <slug> "<title>" --status ready-for-agent --blocked-by "<blockers or none>"`
>
> Commit the ticket files and the spec to the default branch before finishing — planning artifacts must be on master before implementation starts.
>
> Report back: the feature slug, the ticket list in order (number, title, blocked-by, one-line what-it-delivers), and any Open Questions from the spec that remain unresolved.

Wait for the report.

## Stop gate — brief the user

This is the one checkpoint before any code is written. Present it clearly and conversationally — explain what was found and what you're about to do, not just list files.

Structure the brief as:

**What the exploration found.** A short paragraph: what the feature touches in the codebase, which patterns it extends, what's greenfield.

**The plan.** The spec's recommended approach in one sentence, then the ticket list as a numbered table:

| # | Title | Blocked by | Delivers |
|---|-------|------------|----------|
| 01 | … | none | … |
| 02 | … | 01 | … |

**Open questions** (if any remain from the spec). For each: the question, the recommended default, and what you'll do if the user doesn't respond (proceed with the default).

**Anticipated stop-gates.** Any tickets that look like they'll hit a real architectural decision or irreversible action — call them out by number so the user isn't surprised mid-run.

**What happens when you say go.** One paragraph: you'll branch a worktree (if one isn't already open), run the tickets in the order above via sequential sub-agents (one ticket at a time, claim → implement → close, fresh sub-agent each time), run a final Standards review over the whole batch, and hand back a PR description and an explainer of what was built.

Then ask: **"Should I start implementation?"** Do not proceed until you have a yes.

## Phase 4 — implementation (after confirmation)

Invoke `/orchestrate <spec-path>` to drive implementation. That skill handles the sequential per-ticket loop, the final Standards review, and the completion report — don't re-implement it here.

If the user filtered the run to specific ticket numbers (e.g., "just 01 and 02"), pass those: `/orchestrate <spec-path> #01 #02`.

If no worktree exists yet, resolve that with the user before invoking orchestrate — it won't run from the main worktree.

## What this skill does not do

- Code review, implementation, or testing directly — that's `/implement` inside each ticket's sub-agent
- Re-grill the user — the whole point is to skip the interview. Open Questions are flagged at the stop gate, not surfaced one-by-one
- Create tickets that already exist — check `.seed/issues/<slug>/issues/` before the ticket phase and skip any that are already there
- Push branches or open PRs — that stays the user's call after the completion report
