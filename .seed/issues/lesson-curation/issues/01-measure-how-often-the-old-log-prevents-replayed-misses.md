---
Title: Measure how often the old log prevents replayed misses
Status: ready-for-agent
Blocked by: none
---

## What to build

The baseline half of the spec's "Evaluation: the old log against the new": the fixtures, the grader, and the _old_ and _none_ arms (user story 34). Issue 07 runs the _new_ arm on the same fixtures.

What the spec does not say:

- **Pin the _old_ arm by git ref,** never the working tree. Later Issues in this Batch change the bundle, and 07 must compare against the same release. The ref is the branch's merge-base with the default branch when this Issue starts.
- **The specimen lesson is in no committed log.** The velato agent paraphrased it, so scenario 1's fixture writes it in its original wording, "build every rule in the spec section an Issue points at, or stop and ask", as a `gotcha` among distractors.
- **Distractors come from seedling's own log,** so no other repository's data lands in this one. Scenario 2's fixture is a seedling checkout at the pinned ref, carrying the manifest lesson where it already lives.
- **The maintainer-only folder needs its manifest exclude entry in the same change.** The manifest-coverage test sees only tracked files, so it passes until the folder is committed.
- **Cost:** three scenarios × two arms × five runs, plus three sweep-check runs, is 33 sessions. Run them as subagents or headless sessions, never in this session's own context.

## Acceptance criteria

- [ ] The three scenarios exist as fixtures that build a fresh repository per run, each with a hidden check the session cannot see.
- [ ] The _old_ arm runs the bundle at the pinned ref with the log as it stands; the _none_ arm runs with memory `inactive`.
- [ ] Each scenario ran five times per arm, each run a fresh session with no forked context, on a prompt identical across arms that never names the pitfall.
- [ ] The sweep check ran three times on the _old_ arm, and the grader read each run's log diff.
- [ ] The grader reports pitfalls avoided out of five and digest size in words, per scenario and arm.
- [ ] The fixtures and the grader live in a maintainer-only folder that the manifest excludes from the bundle.
- [ ] The closing note records the results table, the pinned ref, and the model the runs used.
