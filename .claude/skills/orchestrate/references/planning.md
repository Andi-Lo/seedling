# Planning phases — idea mode

Used when `/orchestrate` was invoked with an idea rather than a spec path (§1). Three phases, each a sub-agent, turn the idea into a spec and its tickets; once they land on disk, control returns to the skill's shared self-briefing and gate flow (§3 onward) exactly as if a spec path had been passed directly.

## Resume check, before spinning up anything

Pick a short kebab-case feature slug from the idea, then check `.seed/issues/<slug>/`:

- **Neither `spec.md` nor tickets exist** — run all three phases below.
- **`spec.md` exists, no tickets** — skip to Phase 3, using the existing spec.
- **Both exist** — skip straight to §3 ("Brief yourself, then build a handoff packet per ticket") with that spec-path, the same resume point a directly-passed spec path would use.

Phases 1 and 2 split `/explore-spec`'s own agent-brief (spec tier, `skills/explore-spec/SKILL.md`) across two sub-agents instead of one, because here explore and draft run as separate steps rather than one continuous brief. Build each phase's sub-agent prompt by pasting the named steps from that agent-brief **in full, verbatim** — never reworded — plus the phase-specific framing below, so the drafting discipline itself (what counts as grounded, the self-check questions) stays owned by `/explore-spec` alone and can't quietly drift between the two. Explore-spec's own step numbers won't match these phase numbers where a pasted step cross-references another step of its own brief — retarget those references to the phase they land in here (e.g. its "step 5" becomes "Phase 2" below).

## Phase 1 — explore

Spin up one background sub-agent (`subagent_type: "Explore"`, `run_in_background: true`). Build its brief by pasting, in full: `/explore-spec`'s step 1 (the `CONTEXT.md`/`docs/adr/` reading — spec-tier portion only) and step 2, "Explore before assuming." Append:

> Report back what you found (grounded in real files and symbols, not guesses), what's greenfield, and which existing patterns the implementation should follow. Do not write any files. Idea: `<the user's idea verbatim>`

## Phase 2 — spec draft

Spin up a spec-drafting sub-agent (`subagent_type: "general-purpose"`, `run_in_background: true`). Build its brief by pasting, in full: `/explore-spec`'s agent-brief opening line (interview-free framing), step 3 ("Weigh 2-3 real approaches"), step 4 ("Separate what you resolved from what you didn't"), step 5's spec-tier branch ("Write the draft"), and step 6 ("Self-check before finishing"). One deviation from step 5's text: write to `.seed/issues/<slug>/spec.md` (create the directory if needed) and **commit it** once the self-check passes — step 5's "do not commit" is for `/explore-spec`'s own co-authoring round, which idea mode skips entirely. Prepend:

> Codebase findings: `<Phase 1 report>`

## Phase 3 — ticket breakdown

Spin up a ticket-drafting sub-agent (`subagent_type: "general-purpose"`, `run_in_background: true`):

> Read the spec at `.seed/issues/<slug>/spec.md` in full, then read `skills/to-tickets/SKILL.md` and `docs/agents/issue-tracker.md` for the ticket-breakdown rules and `seed:new-issue` conventions.
>
> Apply the tracer-bullet rules from those docs to break the spec into tickets. For each ticket, run: `npm run seed:new-issue -- <slug> "<title>" --status ready-for-agent --blocked-by "<blockers or none>"`. If a prerequisite surfaces after earlier tickets are already drafted, give it the next number and `--blocks <NN,NN>` to name every ticket it now gates — never a sub-number (`01a`), never renumbering; numbers are identity, `Blocked by` is order (`docs/agents/issue-tracker.md`).
>
> Commit the spec and ticket files to the default branch before finishing — planning artifacts must be on master before implementation starts.
>
> Report back: the feature slug, the ticket list in order (number, title, blocked-by, one-line what-it-delivers), and any Open Questions from the spec that remain unresolved.
