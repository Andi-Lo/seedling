---
Title: Merge-class conflicts are written out to a side directory, not discarded
Status: ready-for-agent
Blocked by: 02, 03
---

## What to build

A `merge`-class file — the hook wiring, `.gitignore`, `.prettierignore` — keeps today's behaviour when things go well: matches its marker → `updated`; edited with a stored base and the edits touch different lines → `merged`. What changes is what happens when they don't:

- A genuine conflict is no longer thrown away. The merge engine's marker-bearing output goes to a gitignored side directory under the seedling state directory, mirroring the file's path, so the consumer can open it in their editor's merge view and see exactly which lines each side changed. The real file is still never touched — the existing guarantee that no conflict marker ever reaches the consumer's tree holds. The report line is `conflict`, with the side-directory path and the resolutions (ticket 07's `--force <path>`, or edit and re-apply) inline.
- The side directory is emptied at the start of every apply, so a stale conflict from last release never masquerades as a current one.
- A locally edited merge-class file with no stored base (it predates the base store) is also a `conflict` now, rather than a silent skip — but with only local and incoming available, the side-directory file carries a two-way diff and says so at its top.
- The shipped `.gitignore` default gains the side-directory entry; being merge-class, existing consumers receive it through the ordinary three-way merge.
- The broken-import guard treats `conflict` and `collision` as stale sources, exactly as it treated `skip`, and keeps its non-zero exit.

After this ticket the `skipped` outcome no longer exists anywhere in apply's plan or report: every file that used to land there lands in `overwrote`, `collision`, `kept`, or `conflict`. A missing `git` degrades the same loud way three-way merge already does: the file lands as `conflict` with a message that the merge engine was unavailable, never as a silent skip.

## Acceptance criteria

- [ ] A merge-class file whose local and incoming edits touch the same lines is left byte-for-byte untouched, reported as `conflict`, and the side directory holds a file at the mirrored path containing git's conflict markers
- [ ] A merge-class file edited locally with no stored base is reported as `conflict`, and its side-directory file opens with a line saying only a two-way diff was possible
- [ ] Running apply again with nothing conflicting leaves the side directory empty, and a stale side-directory file from a previous run is gone before the new report prints
- [ ] A real build ships a `.gitignore` that ignores the side directory
- [ ] The broken-import guard reports a written `.mjs` file whose relative import resolves to a `conflict` or `collision` path, and apply exits non-zero, exactly as it did for `skip`
- [ ] No test, plan field, report line, or doc sentence still names a `skipped` outcome; the plan's outcome set is asserted to be exactly `created`/`updated`/`repaired`/`overwrote`/`merged`/`conflict`/`collision`/`kept`/`default-changed`
- [ ] When the merge engine cannot be spawned, the file lands as `conflict` with the unavailability named in its line, and a warning still prints once at the end
