---
Title: Pipeline integration for the memory skill
Status: resolved
Blocked by: 05, 06
---

Type: grilling

## Question

How does the memory skill wire into seedling's existing pipeline, and where is
the boundary against the surfaces that already exist?

Consuming #05 (taxonomy) and #06 (write path), decide:

- **Integration points** — does `seed:start` surface prior learnings for the
  ticket at hand? Does `seed:close` / `/fix` append findings? Does the
  findings-rule fork (see `CLAUDE.md`) feed the log?
- **The boundary** — memory must complement, not duplicate, closure notes,
  `Ticket:` trailers, ADRs, and `CONTEXT.md` (see the map's Notes). Draw the line
  explicitly so entries don't restate what those already hold.
- **Mechanism** — new skill instructions, hooks in `.claude/settings.json`, or
  `.seed/scripts` — and what stays a manual judgment call. Includes the
  **skill-surface architecture**: one umbrella `/memory` skill vs focused
  surfaces per verb. #06 recommends focused surfaces — `/remember` (write),
  read mostly automatic per #07, `seed:memory-consolidate` (#07) and
  `seed:memory-state` (#09) as scripts

Every integration point must respect the feature state (#09): `seed:start`
surfaces learnings only when active/paused/local, and appends only when not
paused/inactive.

Think about the arguments for the scripts, what makes sense to be able to query

The capstone that turns the pieces into a workflow. Blocked until #05 and #06
land.

## Answer

Resolved by grilling against the existing pipeline surfaces (`docs/WORKFLOW.md`,
`docs/agents/issue-tracker.md`, `docs/agents/quality-gate-hooks.md`) rather than
inventing new ones — every integration point below is a slot that already exists
in `seed-start.mjs`, `seed-close.mjs`'s callers, or `GATE_STEPS`.

### Skill-surface architecture — locked

Accepting #06's recommendation: **no umbrella `/memory` skill.** Four focused
surfaces, one per verb:

- `/remember` — write (#06).
- an automatic digest at `seed:start` — read (this ticket wires the slot; #07
  owns the digest's shape and condensation).
- `seed:memory-consolidate` — condense (#07).
- `seed:memory-state` — toggle (#09).

No fifth "query" surface for v1. #02's cheap grep/filter retrieval is enough to
implement as a flag on the digest call itself (`--feature`, `--tag`, `--type`)
rather than a standalone skill — a manual query is an edge case, not a seam
anything nudges toward, so it doesn't earn its own context pointer yet. Revisit
if the automatic digest proves insufficient once the log has real content.

### Integration point 1 — read, at `seed:start`

`seed-start.mjs` already ends its claim block with a `pipeline:` line before the
"close it with" hint (see the script). That's the slot: immediately after it, a
`Relevant memory:` block, filtered by `parts.feature` — the schema's
feature-slug field (#05), matching how the script already carries `parts` for
the ticket it just claimed.

Gated by state (#09): print nothing when `inactive`; print the digest when
`active`/`paused`/`local` (a `paused` project still has a log worth reading,
only writes are frozen). Mechanical, no judgment involved, so this is a
**script change**, not a skill instruction — `seed-start.mjs` calls into
whatever digest-read function #07 lands on.

### Integration point 2 — write nudge, at the `seed:close` seams

**Not a hook.** #06 already ruled out unattended auto-append ("one write path
also means one guardrail chokepoint") — deciding whether a lesson clears the
#03 bar (costly, non-derivable, actionable, recurring) is a judgment call, and
hooks enforce mechanical checks, not judgment. So this is a **skill-instruction
nudge**, placed at the two seams that already precede a commit:

- `skills/implement/SKILL.md`'s close-out step, immediately before "Close out
  by running `seed:close`".
- `skills/fix/SKILL.md`'s step 6 ("Verify and commit"), immediately before the
  commit.

Proposed text for each (leaning on the #03 test as an existing leading word
rather than restating its criteria):

> Before closing, weigh whether this ticket left a lesson worth keeping — the
> #03 test: costly, non-derivable, actionable, recurring. A repo-wide fact
> belongs in `CONTEXT.md`, a hard decision in an ADR; a granular trap,
> dead-end, gotcha, or recipe from this ticket's own execution is `/remember`'s
> job instead.

> A root-cause trace is exactly the kind of dead-end or gotcha memory exists
> for — weigh the same #03 test before committing, and `/remember` it if it
> clears the bar.

`/orchestrate` needs no separate wiring: it drives every ticket through
`/implement` and every finding through `/fix`, so both nudges are inherited.

**Does the findings-rule fork feed the log?** No — orthogonal questions at the
same seam. The findings rule (`CLAUDE.md`) decides whether a pre-existing
problem gets a new ticket; the memory nudge decides whether this ticket's own
execution left a granular lesson worth keeping. Either, both, or neither can
fire at one close-out.

### Integration point 3 — validation, in the `Stop` gate

Add one entry to `GATE_STEPS` in `.claude/hooks/lib/quality-gate-steps.mjs`,
alongside the existing `issue frontmatter` step:

```
{ name: 'memory log', command: 'node .seed/scripts/seed-validate-memory.mjs' }
```

Same pattern as `seed-validate-issues.mjs` — #05 already specified the
validator as no-op on an absent log, so this step costs nothing in the
`inactive` state. **No CI leg**: this repo has no CI pipeline yet
(`docs/agents/quality-gate-hooks.md`), so the "CI/push-protection" layer #01
sketched stays a documented follow-up for whenever CI exists, not a gap this
ticket leaves open.

### The boundary, restated as a routing question

The map's Notes already draw the line (memory holds ephemeral/granular
learnings; `CONTEXT.md`/ADRs/closure-notes hold the durable ones). The nudge
text above operationalizes it at the point of use: an agent weighing whether
to `/remember` something is handed the same three-way routing (`CONTEXT.md`
vs. ADR vs. `/remember`) instead of defaulting to memory for everything that
doesn't obviously belong elsewhere.

### Downstream consequences

- **#07** — owns the digest's actual shape/condensation; this ticket only
  fixes where `seed-start.mjs` calls into it and what it's filtered by
  (`feature`).
- **#09** — the state check gating both the digest print and future writes;
  this ticket assumes `inactive`/`active`/`paused`/`local` land as named.
- **Implementation** — this is a design ticket, not a build (per the map's
  Notes: "Plan, don't do"). The three integration points above are ready to
  cut into tracer-bullet tickets once `/to-spec` → `/to-tickets` runs.
