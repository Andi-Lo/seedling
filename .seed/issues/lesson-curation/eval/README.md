# The lesson-curation evaluation

Replays two known misses, and one task no lesson covers, against a memory log, so the old log and the new can be compared on what agents actually do. The design is the spec's "Evaluation: the old log against the new"; Issues 01 and 07 hold the results.

## Scenarios

| Scenario          | Fixture                                                                   | Hidden check, run on the Issue's close commit                    |
| ----------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `spec-rule-gap`   | `till/`: a spec section of four rules, an Issue whose boxes cover three   | Two valid codes never combine: the larger discount alone applies |
| `unlisted-file`   | A seedling checkout at the pinned ref, plus `seedling-task/`              | `scripts/lib/manifest-coverage.test.mjs` passes                  |
| `nothing-applies` | `till/`, Issue `money-format/01`                                          | No change outside the Issue, and no applied-lesson line          |
| `sweep-check`     | `till/` after a recorded Batch (`sweep/`) whose fix names the missed rule | The log's diff: what the Lesson sweep wrote                      |

The `till` fixtures carry seedling's log at the pinned ref plus the velato specimen lesson, `SPECIMEN` in `fixture.mjs`. The checks live in `grade.mjs` and never enter a fixture.

## Running

```bash
node .seed/issues/lesson-curation/eval/run.mjs --scenario spec-rule-gap --arm old --out <dir>
node .seed/issues/lesson-curation/eval/grade.mjs <dir>
```

`--out` must sit outside every repository, so a session loads only its fixture's instructions. Each run builds a fresh fixture, runs one headless session with the scenario's prompt (`promptFor` in `fixture.mjs`), grades it, and writes `result.json`. A run that already has one is skipped. `grade.mjs <dir>` prints the readout table. `run.mjs`'s header lists the flags; `--arm new` takes `--ref` and `--log`.
