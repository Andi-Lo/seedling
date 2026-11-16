---
name: improve-harness
description: "Maintainer-only: run seedling's own improvement cycle over the lessons of seedling and every consumer checkout in consumers.json. Runs `npm run collect-candidates`, then `/seed improve` with the merged candidates file. Writes nothing in a consumer."
---

# /improve-harness

Seedling's own improvement cycle reads the evidence where most of it sits: the memory logs of the consumer checkouts on this machine. The spec is `.seed/issues/improvement-cycle/spec.md`.

Nothing here writes in a consumer checkout. A consumer retires its own lesson after it syncs the release that carries the change.

## 1. Collect

From seedling's main checkout, on the default branch, run:

```bash
npm run --silent collect-candidates > .seed/.local/improve-candidates.jsonl
```

`--silent` keeps npm's banner out of the file.

Stderr names each checkout with its branch, its bundle `VERSION`, and its candidate count, or the reason it was skipped. A checkout on a branch other than its default ranks that branch's log: say so in the report. When the script prints `No consumers listed`, report that `consumers.json` is missing and stop; `/bump-consumers` step 1 says how to fill it.

## 2. Run the cycle

Run `/seed improve .seed/.local/improve-candidates.jsonl`, following its reference in full. The file takes the place of the command's own ranking. Seedling's own records carry `consumer: "seedling"`, the main checkout's folder name, and are this repository's own lessons.

## 3. Report

The cycle's report is the last message. Add one line per checkout from step 1's stderr, and name each consumer that needs a sync because a later release fixed its pitfall.
