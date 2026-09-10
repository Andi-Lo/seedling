---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Claim the ticket you were invoked with: `npm run seed:start -- <ticket path>`.

Before any edit, read the parent spec's `## Seams` and `## Placement` sections. The spec path is derived from the ticket's own location: drop the ticket's `issues/<NN>-<slug>.md` tail and add `spec.md` — `.seed/issues/<feature-slug>/issues/<NN>-<slug>.md` becomes `.seed/issues/<feature-slug>/spec.md`. If the spec has no Placement section, note that and continue; migrating old specs is out of scope.

Three things are a stop, not a choice to make silently: creating a file outside Placement's declared Home, adding or moving a seam Seams doesn't list, and introducing a module the spec didn't name. Ask the user before doing any of them.

Implement the work described by the user in the spec or tickets.

Use /tdd where possible, at pre-agreed seams.

Run typechecking regularly and single test files regularly.

When writing a code comment you MUST follow `skills/code-comments/SKILL.md`

You MUST ask me if you should hand over your work to code-review, after adding non trivial code and apply review fixes where applicable. The one exception: when code-review runs, resolve every code-comments finding it reports — fix it, or rewrite the flagged comment until it clears code-comments' own bar — before running seed:close; that category doesn't get the "where applicable" latitude the rest of the Standards axis does.

Before closing, weigh whether this ticket left a lesson worth keeping — the #03 test: costly, non-derivable, actionable, recurring. A repo-wide fact belongs in `CONTEXT.md`, a hard decision in an ADR; a granular trap, dead-end, gotcha, or recipe from this ticket's own execution is `/remember`'s job instead. If a stop earlier in this ticket already flagged something worth keeping, recall it now rather than re-deriving it.

Close out by running `npm run seed:close -- <ticket path>` (see "The start/close ritual" in `.seed/agents/docs/issue-tracker.md` for the flags, including the closure-note escape hatch). This is the terminal state of the phase — a closed ticket — and the last stage of the pipeline; there is no next phase to hand off to. If a finding surfaces mid-ticket that would exist regardless of this ticket, give it its own ticket per the findings rule in `.claude/rules/seedling.md` rather than folding it in here.
