---
Title: A one-variant comprehension run goes from case files to a report, seeded with the doc-comprehension suite
Status: ready-for-agent
Blocked by: none
---

## What to build

The tracer through every layer of the eval harness. It covers the `eval-harness` Skill, the case format, `prepare`, the `seed-eval` Workflow, and `report`, and it runs on the real `doc-comprehension` suite instead of a toy one.

Delivers Behaviours 1, 3, 5, 7, 8, 12, 14, 21, 22 and 23 in full, and these in part:

- 2: the comprehension kind
- 15: scoring, without the regression rule
- 16: the one-variant report
- 18: the Skill's instructions for comprehension runs
- 19: the `doc-comprehension` suite

Implementation Decisions: Case format, Blinding, Grading (comprehension), Cost estimate, Doc version, Answers per case, Run id, Seeding `doc-comprehension`.

Findings from cutting:

- The 320 scenarios come from the trim evaluation's scenario file, which the spec's Further Notes place in a local folder; it is committed as `research/01-doc-trim-evaluation/scenarios/<doc>.json`, one file per doc, and `files.tsv` beside it names each doc's pre-trim commit. Each records the pre-trim blob of its doc. The 20 scenarios of `improve` and `challenging` have no current doc to answer from.
- The first baseline run therefore lists every case on a trimmed doc as possibly stale (Behaviour 22). That is expected.
- Regenerating stale cases waits for #02's generation step. Until then the baseline is provisional, and the report says which cases make it so.
- A suite with no earlier run has no token history. Its first `prepare` estimates from the agent count alone and says so.
- The Workflow's smoke test here is the one-case comprehension suite named in the spec's Testing Decisions. The task half of that smoke suite belongs to #03.

## Acceptance criteria

- [ ] `prepare` refuses a suite with an invalid case and names the case and the problem.
- [ ] `prepare` writes a run folder whose plan names every agent under a neutral label, and prints the agent count and a token estimate before anything starts.
- [ ] The `seed-eval` Workflow, given a run folder, writes its results there and changes nothing else in the repository.
- [ ] The grader never sees the variant's name, ref or model.
- [ ] `report` writes a score per case (1, 0.5 or 0) against each frozen expected answer, every grader note, and the run's agent count and token use.
- [ ] Each comprehension case gets the suite's number of answers, or `--answers <n>` when prepare is given it, and `report` scores the case as their mean with its lowest and highest answer beside it.
- [ ] `report` lists each case whose doc in the first variant differs from the version the case recorded as possibly stale.
- [ ] The run records its usage, and the next `prepare` of the same suite estimates from it.
- [ ] The `doc-comprehension` suite holds the 320 scenarios as case files, each with its pre-trim doc version, and one baseline run on the current docs has a report.
- [ ] The one-case smoke suite runs end to end, and its result is recorded in Built.
- [ ] `sync` copies nothing of the eval harness. Its scripts carry `MANIFEST.exclude` entries.
- [ ] The Skill's instructions cover picking the comprehension suite, the cost shown before a run, and reading the report.
- [ ] Fast tests cover case validation, blinding, scoring, the staleness flag, the cost estimate and report rendering, against fixture run folders.
