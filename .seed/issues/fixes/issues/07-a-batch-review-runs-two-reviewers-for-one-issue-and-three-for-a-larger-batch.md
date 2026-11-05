---
Title: A Batch review runs two reviewers for one Issue and three for a larger Batch
Status: ready-for-agent
Blocked by: none
---

## What to build

`/seed implement` always passes `architecture` to `/seed review`, so every Batch gets four parallel reviewers — Correctness, Spec, Standards, Architecture — each reading the whole diff. On a single-Issue Batch in drafty the review took longer than building the feature, and Correctness plus Standards found almost every real bug.

Shrink the review to the reviewers that earn their read:

- **Correctness absorbs Spec.** The Correctness brief already reads the spec to know what the code should do. One reviewer now asks both "does it do what the spec and Issues asked?" and "does it do it without bugs?". Its report keeps the Spec questions — missing or partial requirements, unrequested behaviour, requirements implemented wrong — with the quoted requirement as a blocking finding's evidence, and those findings still go to the step-6 skeptic.
- **Standards stays its own reviewer.** The smell baseline and code-comments rules are a different reading.
- **The session runs the structural check itself.** `seed.mjs check-structure` is mechanical; the reviewing session runs it and reports each unresolved warning as a blocking finding, with no sub-agent.
- **The Architecture reviewer runs for a Batch of two or more Issues**, or when a standalone review passes `architecture`. A single-Issue Batch skips it: Placement, Seams and the Built sections have nothing to drift against.

Report headings follow the reviewers that ran. Update `## Why separate axes` so its examples match the new split.

`docs/adr/0012-work-and-review-per-batch-not-per-ticket.md` and `docs/adr/0013-every-review-finding-gets-a-verdict.md` describe the review's axis count; add a dated note to each, or a new ADR that supersedes the axis part, per the repo's ADR convention.

## Acceptance criteria

- [ ] `review.md` defines two default reviewers (Correctness including the Spec questions, Standards), the session-run structural check, and the Architecture reviewer for multi-Issue Batches or an explicit `architecture` argument.
- [ ] `implement.md`'s Batch review passes `architecture` only when the Batch holds two or more Issues.
- [ ] The no-sub-agent path runs the same reviewers in sequence: two passes, or three with Architecture.
- [ ] `SKILL.md`'s command table and `help.md` describe the new reviewer set, with no remaining "four axes" wording in the bundle.
- [ ] ADRs 0012 and 0013 carry the change.
- [ ] `scripts/lib/batch-review-presence.test.mjs` and `scripts/lib/subagent-fallback-presence.test.mjs` pin the new reviewer set and the multi-Issue condition.
- [ ] Both host bundles carry the updated text.
