---
State: effort
---

# Eval harness: reusable A/B and expected-outcome evaluations of the Seed bundle

## Problem Statement

A change to the **Seed bundle**'s text or behaviour can quietly change how agents act, and the maintainer has no repeatable way to measure that. Two evaluations ran this month, and both were one-off scripts: the replay of the improvement cycle's precedents (`improvement-cycle` #04) and the doc-trim evaluation that compared 32 trimmed Harness docs and references against their pre-trim text on Sonnet 5.5. Each was rebuilt by hand. Their scenarios were generated fresh on every run, so no later run can ask the same questions. The trim evaluation's ticket A/B was confounded: the pre-trim variant failed the quality gate because presence tests pinned the trimmed text. Its results, branches and worktrees had to be cleaned up by hand. A new feature such as `/seed improve` has no old version to compare against, so it needs expected outcomes rather than an A/B.

## Solution

A maintainer-only eval harness. A **suite** is a folder of **cases** stored as data. A **run** evaluates one or more **variants** of the bundle against a suite. A variant is a git ref plus the model its agents use. A node command prepares the run, checks its outcomes mechanically, and writes its report. A saved Workflow runs the agents and grades them blind. One variant measures the bundle against each case's expected outcome. Two or more variants also compare against each other. The harness starts with three suites taken from this month's evaluations, so the next doc change or improvement-cycle revision is one command away from a comparable measurement.

## Behaviours

1. A suite is a folder of case files under the `eval-harness` Skill. Each case has an id, a kind, the ref it starts from, and how it is judged.
2. A case is one of two kinds. A **comprehension** case names a doc, a question an agent following that doc must answer, and the answer the doc requires. A **task** case names a starting ref, a prompt the agent works unattended, the mechanical checks its outcome must pass, and a rubric for the grader.
3. A comprehension case's question and expected answer are frozen in the case file, so every run of the suite asks the same questions.
4. Generating comprehension cases for a doc is its own step. It drafts questions and expected answers from a named version of the doc into the suite, and the maintainer reviews them before committing them.
5. `npm run eval -- prepare <suite> --variant <name>=<ref>[:<model>] ...` validates every case of the suite and refuses on the first invalid one, naming the case and the problem.
6. Prepare builds each variant as a branch `eval/<run-id>/<variant>`. The branch starts from the run's base and carries the variant's Seed bundle together with the presence tests that pin the bundle's text. A variant's own quality gate therefore passes on the text it carries.
7. Prepare writes the run folder `.seed/.local/evals/<run-id>/` with a plan naming every agent the run will start. Before anything starts, it prints the agent count and a token estimate drawn from earlier runs of the suite.
8. The `seed-eval` Workflow takes a run folder, runs every planned agent, and writes their outputs into that folder as results. It writes nothing else in the repository.
9. Each agent under test runs on its variant's model. A task-case agent works in its own worktree on its own branch `eval/<run-id>/<variant>-<case>-<n>`.
10. A task-case agent stops after the step budget the case sets, or after the same failure three times in a row. It then commits what it has to its branch and reports that it stopped.
11. A task-case agent never pushes, never touches a remote, and never commits outside its own branch.
12. The grader sees each run under a neutral label (R1, R2, …) and never the variant's name, ref or model. The report restores the names.
13. `npm run eval -- check <run-id>` runs each task case's mechanical checks against every branch the run produced and records pass or fail per check in the results.
14. `npm run eval -- report <run-id>` writes `report.md` into the run folder. It holds a score per case per variant, the cases where variants differ, every grader note, and the run's agent count and token use.
15. A comprehension score counts correct as 1, partial as 0.5 and wrong as 0. The report marks a case as a regression when a variant scores below the first variant named at prepare.
16. A run with one variant reports against expected outcomes alone, and a run with two or more variants reports both the expected-outcome scores and the comparison.
17. `npm run eval -- clean <run-id>` names every branch and worktree the run created and removes them after the maintainer confirms. A branch passed with `--keep <branch>` survives, together with the run folder.
18. The `eval-harness` Skill's instructions say which suite fits which kind of change, what a run costs, how to read the report, how to keep a run's useful code, and how to clean up.
19. The harness ships with three suites: `doc-comprehension`, frozen from the doc-trim evaluation's scenarios; `improve-replay`, the precedent cases of `improvement-cycle` #04; and `ticket-replay`, holding `harness-hardening` #58 replayed from its pre-fix commit.
20. `improve-replay` also carries planted cases with a known right answer: a proposal the skeptic must reject, and a lesson that works as a lesson and must get no proposal. Its report states the cycle's rejection rate and its false-proposal rate.
21. Nothing in the eval harness reaches a consumer: `sync` never copies it, and no consumer checkout is written by a run.
22. A comprehension case records the version of its doc it was written against. The report lists every case whose doc differs in the first variant from that version as possibly stale, so the maintainer sees which expected answers to recheck.
23. Each variant answers every comprehension case several times, as many as the suite sets unless prepare is given `--answers <n>`. A case's score is the mean of its answers, and the report shows each case's lowest and highest answer beside it, so a regression that rests on one disagreeing answer shows as one.

## Seams

- **The run folder** is the one seam between the deterministic node command and the agent runner. Prepare writes the plan, the Workflow appends results, and check, report and clean read both. Each side is tested against fixture run folders without the other: the node command with unit tests, and the Workflow by a one-case smoke suite. The alternative, a single agent-driven runner that also builds variants and scores, would leave nothing testable without spending tokens.
- **`npm run eval`** is the command seam, the same shape as `npm run bump-consumers` and `npm run collect-candidates`. Its integration test builds variants in a scratch repository, which is the only part that touches real git.
- **The saved Workflow** (`seed-eval`) runs the agents. It was chosen over a headless `claude -p` runner: it gives a per-agent model, worktree isolation and structured output, and the doc-trim evaluation already ran on it. It needs a Claude Code session to start it, so no run starts from a scheduler.

## Placement

- **Area.** Maintainer tooling: a maintainer-only project Skill, `.claude/skills/eval-harness/`, beside `bump-consumers` and `improve-harness`. Its node command follows the maintainer scripts beside `bump-consumers` and `collect-candidates`.
- **Interface.** `npm run eval -- prepare|check|report|clean`, and the `seed-eval` Workflow started by name with a run folder.
- **Conventions it follows.** ARCHITECTURE.md's Maintainer-only table: a project Skill in its own folder that never syncs, and tests beside their subject. Its Transition note puts maintainer scripts in their current home with `MANIFEST.exclude` entries. Its Test tiers section governs the tests: building variants through git is integration, and validating, scoring and reporting are fast. Run state lives in `.seed/.local/`, which is machine-local and never committed.

## Implementation Decisions

- **Case format.** One JSON file per case, validated by a schema the node command owns. A suite folder also holds a `suite.json` naming its kind, its default step budget, and any fixture builder.
- **Fixture builders.** A suite whose cases need more than a ref, such as `improve-replay`'s template repositories, names a builder module the prepare step runs. `improvement-cycle` #04's `fixtures.mjs` becomes that builder and keeps its clean-history rules.
- **Variant overlay.** A variant takes the run base's tree and replaces the bundle folder and the pinning presence tests with the variant ref's versions. The pinning set is the `*-presence.test.mjs` files that read bundle text, so the overlay carries a doc and every test that pins it. The run base defaults to the first variant's ref.
- **Blinding.** Prepare assigns neutral labels by a seeded shuffle and records the mapping in the plan. The Workflow reads only the labels, and report unblinds.
- **Grading.** The grader runs on the session's default model, whatever the variants under test use, and only with read-only git commands. Comprehension grading compares each answer with the frozen expected answer. Task grading scores criteria met, process (0–10) and quality (0–10), and judges whether the code is worth reusing.
- **Cost estimate.** Each finished run records its agent count and token use in the run folder. Prepare estimates from the suite's last recorded run, and a suite with no history estimates from its agent count alone.
- **Doc version.** A comprehension case stores the git blob id of its doc as it stood when the case was written. Staleness compares that id with the doc's blob in the first variant, the reference a run measures against. A later variant that differs from it is the change under test, not staleness.
- **Answers per case.** `suite.json` names the default, and `doc-comprehension` sets 3. In the doc-trim evaluation, two answers per scenario moved one doc's 20-point score by up to 2 between identical runs.
- **Run id.** `<suite>-<yyyymmdd>-<n>`, passed to the Workflow as an argument, because a Workflow script cannot read the clock.
- **Seeding `doc-comprehension`.** The doc-trim evaluation's 320 scenarios become its cases. Their expected answers come from the pre-trim text, so each records the pre-trim blob, and a case whose doc changed on purpose since then is regenerated (Behaviour 4) before the suite is first used as a baseline.

## Testing Decisions

- Test through the node command's exported functions at the run-folder seam: given a suite and variant specs, prepare writes the expected plan; given a run folder with results, report writes the expected scores and regressions; given a run with branches, clean names exactly those branches. Assert on files written and decisions made, never on internals.
- Fast tests cover case validation, label blinding and unblinding, scoring and the regression rule, the staleness flag, the cost estimate, and report rendering, all against fixture run folders.
- One integration test builds two variants in a scratch repository and asserts the overlay carries the bundle and its presence tests, so each variant's presence tests pass on its own text.
- The Workflow is tested by a smoke suite of one comprehension case and one trivial task case, run by hand when the Workflow changes. Its result is recorded in the Issue's Built section.
- Prior art: `scripts/lib/collect-candidates.integration.test.mjs` and `bump-consumers.integration.test.mjs` for scratch-repository git work; `scripts/lib/test-tiers.test.mjs` for pure listing logic.

## Out of Scope

- Shipping the eval harness to consumers, or letting a consumer evaluate its own Project docs.
- A headless `claude -p` runner, and running evaluations from a scheduler or CI. The run-folder seam keeps that possible later.
- Statistical significance testing. Reports give scores and differences, and the maintainer judges how many runs a decision needs.
- Building `improvement-cycle` #05, or deciding #04's open recommendation. The `improve-replay` suite produces the evidence for those decisions.
- Fixing the 15 regressions the doc-trim evaluation found. They are tracked on the trim's branch.

## Further Notes

- The doc-trim evaluation's results are in `.seed/.local/trim-eval/` on the `claude/ultracode-improvement-cycle-283d7d` worktree: `summary.md`, `regressions.md` and `result.json`. That folder is machine-local. The 320 scenarios to freeze, each with its expected answer, sit in `scenarios.json` beside them, and are copied into the suite when it is seeded.
- `improvement-cycle/research/02-evaluation/readout.md` records #04's run: 0 of 4 routing cases matched, and the skeptic rejected 0 of 22 first replies. That is why `improve-replay` carries planted cases.
- The ticket A/B confound (Behaviour 6) cost a night's comparison. The pre-trim variant's gate was red because `scripts/lib/improve-presence.test.mjs` pinned the trimmed `improve.md` and `challenging.md`.
