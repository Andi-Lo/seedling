---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Claim the ticket you were invoked with: `npm run seed:start -- <ticket path>`.

Implement the work described by the user in the spec or tickets.

Use /tdd where possible, at pre-agreed seams.

Run typechecking regularly and single test files regularly.

You MUST ask me if you should hand over your work to code-review, after adding non trivial code and apply review fixes where applicable. The one exception: when code-review runs, resolve every code-comments finding it reports — fix it, or rewrite the flagged comment until it clears code-comments' own bar — before running seed:close; that category doesn't get the "where applicable" latitude the rest of the Standards axis does.

Close out by running `npm run seed:close -- <ticket path>` (see "The start/close ritual" in `docs/agents/issue-tracker.md` for the flags, including the closure-note escape hatch). This is the terminal state of the phase — a closed ticket — and the last stage of the pipeline; there is no next phase to hand off to. If a finding surfaces mid-ticket that would exist regardless of this ticket, give it its own ticket per the findings rule in `CLAUDE.md` rather than folding it in here.
