---
Title: A Batch review runs two reviewers for one Issue and three for a larger Batch
Status: done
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

- [x] `review.md` defines two default reviewers (Correctness including the Spec questions, Standards), the session-run structural check, and the Architecture reviewer for multi-Issue Batches or an explicit `architecture` argument.
- [x] `implement.md`'s Batch review passes `architecture` only when the Batch holds two or more Issues.
- [x] The no-sub-agent path runs the same reviewers in sequence: two passes, or three with Architecture.
- [x] `SKILL.md`'s command table and `help.md` describe the new reviewer set, with no remaining "four axes" wording in the bundle.
- [x] ADRs 0012 and 0013 carry the change.
- [x] `scripts/lib/batch-review-presence.test.mjs` and `scripts/lib/subagent-fallback-presence.test.mjs` pin the new reviewer set and the multi-Issue condition.
- [x] Both host bundles carry the updated text.

## Built

- No new files. `review.md`'s `## Axes` lists Correctness, Standards, and Architecture; the Correctness axis brief opens with the three spec questions, and its blocking evidence is a failing test for a bug or a quoted line for a requirement.
- Rule: step 5 has the session run `seed.mjs check-structure` while the axes run; each unresolved warning is blocking and reports under `## Architecture` whether or not that axis ran. The Architecture axis brief no longer runs the check.
- Rule: step 2 turns Architecture on by the `architecture` argument; `implement.md`'s Batch review passes it for a Batch of two or more Issues.
- Rule: step 6's skeptic challenges a requirement-quoting Correctness finding and an Architecture blocking finding.
- `SKILL.md`, `help.md`, and `README.md` describe the new reviewer set. ADRs 0012 and 0013 carry dated notes.
- Seams: `scripts/lib/batch-review-presence.test.mjs`, `scripts/lib/subagent-fallback-presence.test.mjs`, and `scripts/lib/implement-batch-presence.test.mjs` pin the axes, the multi-Issue condition, the session-run structural check, and the two-or-three-pass fallback.
- Both hosts take the text from the one bundle source through `sync`.

## Trackbacks

- `scripts/lib/implement-batch-presence.test.mjs` also pinned `/seed review <merge-base> architecture`; the full suite caught it after the two named presence files passed.
