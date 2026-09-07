# Planning phases — idea mode

Used when `/orchestrate` was invoked with an idea rather than a spec path (§1). Three phases, each a sub-agent, turn the idea into a spec and its tickets; once they land on disk, control returns to the skill's shared self-briefing and gate flow (§3 onward) exactly as if a spec path had been passed directly.

## Resume check, before spinning up anything

Pick a short kebab-case feature slug from the idea, then check `.seed/issues/<slug>/`:

- **Neither `spec.md` nor tickets exist** — run all three phases below.
- **`spec.md` exists, no tickets** — skip to Phase 3, using the existing spec.
- **Both exist** — skip straight to §3 ("Brief yourself, then build a handoff packet per ticket") with that spec-path, the same resume point a directly-passed spec path would use.

## Phase 1 — explore

Spin up one background sub-agent (`subagent_type: "Explore"`, `run_in_background: true`):

> Pure discovery — no writing, no decisions. Read `CONTEXT.md` and any `docs/adr/` records that touch the relevant area, then explore the parts of the codebase the feature idea touches: entry points, similar existing features, modules this idea would extend or introduce, and patterns the repo already uses for analogous problems. Also report how the repo already groups code — by feature or by kind — so the placement question in Phase 2 has ground to stand on. Report back what you found (grounded in real files and symbols, not guesses), what's greenfield, and which existing patterns the implementation should follow. Do not write any files. Idea: `<the user's idea verbatim>`

## Phase 2 — spec draft

Spin up a spec-drafting sub-agent (`subagent_type: "general-purpose"`, `run_in_background: true`). Give it the Phase 1 findings and this brief:

> Read `skills/explore-spec/references/spec-template.md` for the exact spec shape, then write a first-cut spec at `.seed/issues/<slug>/spec.md` (create the directory if needed).
>
> Ask no questions. Decisions the code settles go in `## Implementation Decisions`. Genuine judgment calls the user should see go in `## Open Questions` with a recommended default and one sentence on why a human should weigh in. Before writing `## Placement`, read `/codebase-design` and answer whether this feature deserves its own module and where, grounded in the grouping convention Phase 1 reported.
>
> Self-check before finishing: any TBD? Any claim not grounded in something found in the codebase? Any Open Question the code actually answers? Fix inline. Do not commit.
>
> Codebase findings: `<Phase 1 report>`

## Phase 3 — ticket breakdown

Spin up a ticket-drafting sub-agent (`subagent_type: "general-purpose"`, `run_in_background: true`):

> Read the spec at `.seed/issues/<slug>/spec.md` in full, then read `skills/to-tickets/SKILL.md` and `docs/agents/issue-tracker.md` for the ticket-breakdown rules and `seed:new-issue` conventions.
>
> Apply the tracer-bullet rules from those docs to break the spec into tickets. For each ticket, run: `npm run seed:new-issue -- <slug> "<title>" --status ready-for-agent --blocked-by "<blockers or none>"`
>
> Commit the spec and ticket files to the default branch before finishing — planning artifacts must be on master before implementation starts.
>
> Report back: the feature slug, the ticket list in order (number, title, blocked-by, one-line what-it-delivers), and any Open Questions from the spec that remain unresolved.
