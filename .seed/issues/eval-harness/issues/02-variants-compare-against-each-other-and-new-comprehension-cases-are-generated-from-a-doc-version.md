---
Title: Variants compare against each other, and new comprehension cases are generated from a doc version
Status: ready-for-agent
Blocked by: 01
---

## What to build

A/B runs, and the step that keeps the comprehension suite current.

Delivers Behaviours 4 and 6 in full, and these in part:

- 9: each variant's agents run on that variant's model
- 15: the regression rule
- 16: the comparison
- 17: cleaning the run's variant branches

Implementation Decisions: Variant overlay, Seeding `doc-comprehension` (regenerating stale cases).

Findings from cutting:

- The overlay must carry each presence test that pins the bundle's text together with that text. In the trim evaluation, a pre-trim variant built without them failed its own gate before any agent started.
- Proving the overlay means running each variant's presence tests on its own branch, not only checking which files it holds.
- Generation drafts cases into the suite for review and never commits them. Updating an expected answer is a separate, deliberate step from changing the doc it describes.
- With generation in place, regenerate the stale cases that #01's provisional baseline listed, review them, and rerun the baseline.

## Acceptance criteria

- [ ] `prepare` with two `--variant` specs builds one branch per variant, each carrying that ref's bundle and its pinning presence tests.
- [ ] An integration test in a scratch repository builds two variants whose bundle text differs, and each variant's presence tests pass on its own branch.
- [ ] Each variant's agents run on the model its spec names, and the grader runs on the session's default model.
- [ ] `report` shows each variant's score beside the first variant's, and marks a case as a regression when a variant scores below the first.
- [ ] A doc-comprehension run comparing the pre-trim docs with the current docs produces a report that lists its regressions with the grader's causes.
- [ ] Generation drafts questions and expected answers from a named version of a doc into the suite as uncommitted case files, each recording that version.
- [ ] The stale cases from #01's baseline are regenerated, reviewed and committed, and the baseline rerun shows none stale.
- [ ] `clean` names every branch the run created and removes them only after the maintainer confirms.
- [ ] Fast tests cover the regression rule and the comparison report.
