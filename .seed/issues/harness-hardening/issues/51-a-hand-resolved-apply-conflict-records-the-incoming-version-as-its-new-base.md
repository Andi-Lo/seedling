---
Title: A hand-resolved apply conflict records the incoming version as its new base
Status: done
Blocked by: none
---

## What to build

A `merge`-class conflict never converges. `applyDist` records a marker hash and base blob only for paths it writes (`scripts/lib/dist-apply.mjs`, `finish()`), so a `conflict` — and a `keep` answer to it — leaves the marker on the old base. Once the consumer folds the incoming change into their file by hand, every later apply still three-way merges against that stale base, collides with the consumer's own edits again, and reports `conflict`. The CLI's advice, "resolve there and re-apply", cannot work. Observed in drafty on v4.1.1: `.gitignore`, `.prettierignore` and `.claude/settings.json` were hand-merged, and the next `seedling apply --dry-run` still reported all three as `conflict`. `.prettierignore` was still being diffed against an 11-line base from before v3.

The fix is an explicit resolver answer, `resolved`, valid for a `conflict` entry only. It means "I've merged this by hand". The file is left byte-for-byte alone, no side file is written for it, and the incoming content becomes its marker hash and base blob. The next release then three-way merges the consumer's edit against the content they last merged, as it does for any `merged` file. `--interactive` offers `[r]esolved` on conflict entries, and the conflict report line points at it. `keep` keeps its meaning: still unresolved, asked again next time. `collision` and `kept` entries reject `resolved`. For a harness path, recording the incoming hash over different local content would make the next apply overwrite it silently.

## Acceptance criteria

- [x] A conflict answered `resolved` is left byte-for-byte untouched, gets no side file, appears in `plan.markedResolved` rather than `plan.conflict`, and has the incoming content recorded as its marker hash and base blob
- [x] After a `resolved` answer, the next release's apply reports the file `merged`, keeping the consumer's edit and adding the new upstream change. Without the answer the same scenario still reports `conflict` (regression test in `dist-apply.test.mjs`)
- [x] A resolver answering `resolved` for a `collision` or `kept` entry throws before anything is written
- [x] `--interactive` accepts `r`/`resolved` for a conflict entry, re-asks on `r` for any other outcome, and the CLI reports a `resolved` line for it
- [x] The conflict report line, the README's "Updating later" note and CONTEXT.md's Conflict entry name `--interactive` + `resolved` as the way to record a hand merge
- [x] On a scratch copy of drafty holding its three hand-merged files, `apply --interactive` answering `r` for each, followed by `apply --dry-run`, reports none of the three as `conflict`
