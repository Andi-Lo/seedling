---
Title: `seed.mjs lessons` lists ranked candidates and the collection merges those of the consumer checkouts
Status: done
Blocked by: none
---

## What to build

The read-only slice of the spec: the candidates mode of `seed.mjs lessons` and the collection that merges the consumer checkouts' candidates (Implementation Decisions "Candidates", its listing and order rules; "Seedling's own cycle reads its consumers", its first two rules; Seams; Testing Decisions "Ranking", "Candidates listing", "Collection").

What the spec does not say:

- **The run's rules wait for 03.** "Candidates" also holds what a run does with the listing: the default-branch stop, the top three, several logs first, the skips, `<id8>`. This Issue ships the listing and the collection only.
- **The consumer list may not exist.** `consumer-bump` defines it and has no Issues. Whichever lands first creates the gitignored file and its reader; the other reuses both.
- **Harness reports are not read.** That rule waits on `harness-hardening/59` and has no Issue in this Feature.
- **The collection's output is the listing's own format,** so 03 can hand it to `/seed improve` as a candidates file.

## Acceptance criteria

- [x] A candidates mode of `seed.mjs lessons` "prints one machine-readable record per live lesson: short id, type, feature, repo-global mark, `paths`, and the counts — applied, latest application, shown, wrong, and the length of its supersede chain", and "writes nothing".
- [x] The order is "`wrong` count, then applied count, then latest evidence; a lesson with neither comes last", and "the chain length is printed and never ordered by".
- [x] "No lesson is left out for lack of evidence": a lesson with no application, no supersede, and no `wrong` verdict is listed.
- [x] "Counts follow a supersede chain to the record that holds it", and with memory `inactive` the mode prints the one line `seed.mjs lessons` prints.
- [x] The ranking is "a pure function over the rows `countApplied` returns", tested beside `applied.test.mjs`, and the listing is driven end to end in `seed.integration.test.mjs`: "one record per candidate with its counts, the `inactive` line, and nothing written".
- [x] The collection, maintainer-only tooling beside `release` and `reap`, "reads the list of consumer checkouts", "a gitignored file of absolute paths at the repository root, read from the main checkout", and "runs seedling's own candidates code with each checkout as its working directory".
- [x] It "reads each checkout as it stands and names the branch it found and the bundle `VERSION` the checkout runs", returns "one ranked list tagged by consumer" in the candidates mode's record format, and "writes nothing there".
- [x] An integration test shows "two scratch consumers yield one list tagged by consumer; a missing checkout is reported and the rest still run; no file in a consumer changes."
- [x] The collection never ships, and its npm script appears in the README script table.
- [x] `memory.md` describes the candidates mode beside `seed.mjs lessons`, and `CONTEXT.md` defines the candidate.

## Built

- `.claude/skills/seed/scripts/memory/candidates.mjs` — the memory feature's pure ranking beside `applied.mjs`: `rankCandidates` orders `countApplied` rows by `wrong`, `applied`, then the latest of `lastApplied` and `lastWrong`; `candidateRecord`, `formatCandidates`, and `parseCandidates` define the record and the candidates file. Tests beside it in `candidates.test.mjs`.
- `applied.mjs`'s rows gain `lastWrong`, so a `wrong` verdict dates the evidence as an `applied` one does.
- `seed.mjs lessons --candidates [<feature>]` prints one JSON record per line: `id` (short), `type`, `feature`, `repoGlobal`, `paths`, `applied`, `lastApplied`, `shown`, `wrong`, `lastWrong`, `chain` (records on the supersede chain), and `content`. Driven end to end in `seed.integration.test.mjs`.
- Placement decision: the record carries the lesson's `content`, which the spec's field list leaves out. Reading a consumer's lesson through `seed.mjs lesson <id8>` writes `.seed/.local/recall.json` in that checkout, and the collection writes nothing there, so the candidates file holds the text the proposal judges.
- `scripts/lib/collect-candidates.mjs` and its shim `scripts/collect-candidates.mjs` — maintainer-only tooling beside `reap` and `bump-consumers`, in v4's `scripts/` home per the Transition note. `collectCandidates(checkouts)` runs seedling's own `seed.mjs lessons --candidates` with each checkout as its working directory, tags each record with `consumer` (the checkout's folder name), `branch`, and `version` (the bundle `VERSION` in the working tree), and ranks the merged list with `rankCandidates`. A missing or failing checkout reports an `error` and the rest still run. `npm run collect-candidates` prints the records to stdout and one line per checkout to stderr, so its output redirects into a candidates file. It reuses `readConsumerList` from `bump-consumers`, which created `consumers.json`.
- `scripts/lib/collect-candidates.integration.test.mjs` — two scratch consumers, a missing checkout, and an inactive one, at the integration tier.
- `memory.md` documents the candidates mode, `CONTEXT.md` defines **Candidate**, and the README's script table lists `collect-candidates`.
- Lesson f04501b3 applied: 03's criteria under "The run" quote the run rules this Issue defers to it (the default-branch stop, the top three, the skips, `<id8>`).

## Trackbacks

- The fast tier failed on `run-gate.test.mjs`, a test already red on master: it hard-coded four gate steps after 511ed8f removed one. Fixed in its own commit, 16c842d.
- A bare `git stash`, run to check that failure against a clean tree, put this Issue's tracked edits on the shared stash stack; restored by SHA and dropped at once.
