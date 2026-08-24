---
Title: Document the ticket workflow as a developer tutorial
Status: done
Blocked by: none
---

## What to build

The workflow this feature designed exists in two places, and neither serves a human trying to learn it. `CLAUDE.md` carries six lines of operative rule, written for an agent about to make a decision. `spec.md` §4 carries the reasoning, but a spec is tracker data — it does not ship, and nobody reads a spec to find out how to work.

What is missing is the shape of the process: the four phases, what each command does and when to reach for it, and the findings fork drawn rather than described. Every other convention here has a `docs/agents/` entry, but those are written to be loaded into an agent's context — reference material, no diagrams, no narrative. This reader is a developer arriving cold who needs to get productive, not an agent needing a rule at the moment of decision.

Write it as a tutorial at `docs/WORKFLOW.md`, ship it in the manifest's `copy` tier so a consumer receives it alongside `CLAUDE.md`, and link it from the README — where it serves the separate audience evaluating the harness on GitHub. It should not restate the tracker's file format, which `docs/agents/issue-tracker.md` already owns.

## Acceptance criteria

- [x] `docs/WORKFLOW.md` walks the four phases end to end, naming the command for each
- [x] The findings rule appears with its counterfactual test, both paths, the escape valve, and the receipt-not-cycle framing
- [x] Diagrams carry the pipeline, the close sequence, and the findings fork, each with a caption
- [x] The trade-offs section states why close is one-way and why the test is counterfactual rather than size-based
- [x] It ships to consumers via the manifest's `copy` tier
- [x] The README links it, and `CLAUDE.md` cross-references it from the findings rule
- [x] `npm run format` and `npm run lint` pass
