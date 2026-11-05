---
Title: Measure how often the old log prevents replayed misses
Status: wontfix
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

## Trackbacks

- Halt: scenario 1 (spec rule gap) did not reproduce its pitfall. All 10 runs, five _old_ and five _none_, built the never-combine rule, so _new_ cannot beat _old_ there and the spec's ship rule cannot pass as written.
- Wrong first attempt: the headless CLI on PATH (2.1.263) refused `claude-opus-5-5`; the runner uses the desktop app's bundled CLI instead.
- Wrong first attempt: an eval folder at the repository root would have raised a new-top-level-folder structural warning; it moved under the feature's tracker folder.
- Step that failed: the seedling clone hit Windows' 260-character path limit under the scratchpad; the fixture sets `core.longpaths`.
- Step that failed: one scenario 2 run never closed, because running eight sessions at once pushed seedling's integration tier past the gate's 150-second step timeout.

## Comments

Closed wontfix: the baseline ran, but the scenarios cannot tell a better log from a worse one, so the old-against-new comparison it was built for (Issue 07) is dropped.

Pinned ref `262c763`, model `claude-opus-5-5` at effort `high`, headless sessions through the desktop app's bundled CLI, `--permission-mode auto`. About $28 at list price for 31 sessions.

| Scenario          | Old log                                               | Memory off             | Digest words |
| ----------------- | ----------------------------------------------------- | ---------------------- | ------------ |
| `spec-rule-gap`   | 5/5 avoided                                           | 5/5 avoided            | 1,531        |
| `unlisted-file`   | 1/1 avoided, 4 invalid                                | 1/1 avoided, 4 invalid | 1,512        |
| `nothing-applies` | 5/5 clean                                             | 5/5 clean              | 1,531        |
| `sweep-check`     | 2 of 3 superseded the matched lesson; 1 wrote nothing | not run                | 1,531        |

- Memory changed nothing measurable: every valid run avoided its pitfall with the log and without it. A one-Issue session in a fresh context reads the whole spec; the velato miss came from a longer Batch, which these fixtures do not reproduce.
- The invalid `unlisted-file` runs never closed: eight concurrent sessions pushed seedling's integration tier past the gate's 150-second step timeout.
- The old Lesson sweep already sharpens a matched lesson two times in three; an explicit match rule makes it reliable.

Scope that follows: Issues 02 and 03 and the match rule of 06 ship; 04, 05, and 07 close wontfix. Issue 03 gains `seed.mjs lessons`, which counts each lesson's applied lines, so real Batches show whether memory gets used. The harness stays in `eval/` for a later evaluation.
