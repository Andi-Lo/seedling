---
Title: `seed.mjs lessons` lists ranked candidates and the collection merges those of the consumer checkouts
Status: ready-for-agent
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

- [ ] A candidates mode of `seed.mjs lessons` "prints one machine-readable record per live lesson: short id, type, feature, repo-global mark, `paths`, and the counts — applied, latest application, shown, wrong, and the length of its supersede chain", and "writes nothing".
- [ ] The order is "`wrong` count, then applied count, then latest evidence; a lesson with neither comes last", and "the chain length is printed and never ordered by".
- [ ] "No lesson is left out for lack of evidence": a lesson with no application, no supersede, and no `wrong` verdict is listed.
- [ ] "Counts follow a supersede chain to the record that holds it", and with memory `inactive` the mode prints the one line `seed.mjs lessons` prints.
- [ ] The ranking is "a pure function over the rows `countApplied` returns", tested beside `applied.test.mjs`, and the listing is driven end to end in `seed.integration.test.mjs`: "one record per candidate with its counts, the `inactive` line, and nothing written".
- [ ] The collection, maintainer-only tooling beside `release` and `reap`, "reads the list of consumer checkouts", "a gitignored file of absolute paths at the repository root, read from the main checkout", and "runs seedling's own candidates code with each checkout as its working directory".
- [ ] It "reads each checkout as it stands and names the branch it found and the bundle `VERSION` the checkout runs", returns "one ranked list tagged by consumer" in the candidates mode's record format, and "writes nothing there".
- [ ] An integration test shows "two scratch consumers yield one list tagged by consumer; a missing checkout is reported and the rest still run; no file in a consumer changes."
- [ ] The collection never ships, and its npm script appears in the README script table.
- [ ] `memory.md` describes the candidates mode beside `seed.mjs lessons`, and `CONTEXT.md` defines the candidate.
