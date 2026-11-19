# The doc-trim evaluation

The A/B evaluation that checked the 32 trimmed Seed docs against their pre-trim text on 2026-11-17, with Sonnet 5.5 as the agent under test. `eval-harness` #01 freezes its question catalog into the `doc-comprehension` suite, so a later doc change can be measured the same way.

## Contents

- `scenarios/<doc>.json` — the question catalog: 10 questions per doc, 320 in all, each `{ "q", "expected" }`. Opus wrote them from the pre-trim text, with the answer that text requires.
- `questions/<doc>.txt` — the questions of the 12 docs that regressed, as the recheck after the fixes asked them again.
- `files.tsv` — each doc's repository path and the commit holding its pre-trim text, the old arm: `git show <commit>:<path>` prints it byte for byte. That commit is also the version a question was written against.
- `result.json` — the raw result: `comprehension` (each answer and its grade, per arm) and `ticket` (the six runs of `harness-hardening` #58).
- `summary.md` — the findings as written on the day: 97.9% old against 95.5% new, 15 regressions across 10 docs, and the ticket A/B.
- `regressions.md` — each regression with its question, both answers, its cause, and a one-sentence fix.

## The recheck after the fixes

The 15 regressions and 3 weakened rules were fixed one commit per doc, and Sonnet answered the 12 affected docs' frozen questions again:

- tracker-internals and `SKILL.md` scored 20 of 20; issue-tracker and clean-english 19.5; memory, help and tickets 19.
- codebase-design-deepening scored 20 and codebase-design 18.5.
- architecture scored 17.5, and its pre-trim text 18 with the same grader, short on the same two questions.
- With two answers per question, one doc's score moves by up to 2 points from run to run.

## Questions on docs that no longer exist

`improve` and `challenging` left the bundle with the improvement cycle's run flow (tag `improvement-cycle-v1`). Their 20 questions stay as prior art for the redesigned cycle.
