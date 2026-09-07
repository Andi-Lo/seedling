---
Title: Give the pipeline a placement decision, not just a seam decision
Status: needs-triage
Blocked by: none
---

Type: grilling

## Question

Where in the pipeline does the decision "where does this feature live, and does it get its own module" get made, and who carries it forward?

## Background

`/to-spec` has a seam step: sketch the seams you will test at, prefer existing ones, propose new ones as high as possible, confirm with the user. `/implement` builds at those pre-agreed seams. That answers a testing question. Nothing in the chain asks the placement question.

Observed in a consumer project: a word-highlight feature spanning several files, fully tested, all green, and every file landed in the generic `lib` folder beside unrelated code. What should have existed is a `word-highlight` module with one entry point and everything else internal. `/codebase-design` has the vocabulary for exactly this (depth, locality, seam vs interface) but no step makes anyone read it at the moment the choice is made.

Why the sub-agent does this: a ticket says "add the tokenizer" and "add the matcher". Each is a small delta, and the path of least resistance for a small delta is the nearest folder that already holds similar files. Nobody decided the feature is a module, so no single ticket had the standing to create one. What falls between tickets does not happen.

The `/explore-spec` template, which an idea-entry mode would use, has only "modules to build or modify" under Implementation Decisions. No seam section and no placement section.

## To grill

- Placement belongs in the spec before the ticket split, since tracer-bullet slices cut across seams and need to know where the layers meet. Confirm.
- Proposed spec section beside Seams: **Home** (directory or package the feature owns, new or extended), **Interface** (the one or two things callers import), **Convention it follows** (whether the repo groups by feature or by kind, found during exploration).
- The spec-drafting agent reads `/codebase-design` before writing and answers "does this deserve to be a deep module, and where?"
- The explore agent reports how the repo already groups code, so the placement question has ground to stand on.
- Does the placement go in the handoff packet or in each ticket? Proposal: packet, regenerated per run from the current spec, so it cannot go stale.
- Define orchestrate's architectural stop-gate as "adds or moves a seam not in the spec". A sub-agent that halts there gets the spec amended, then the run resumes.
- The final Standards review checks the diff against the declared home: any file created outside it is a finding.
- Does `/to-spec` gain the same section, so the interview path and the idea path produce the same spec shape?

## Outcome

A decision on where placement reasoning sits and who carries it, and either amendments to the spec template plus orchestrate's stop-gate definition, or a wontfix. Related: ticket 06.
