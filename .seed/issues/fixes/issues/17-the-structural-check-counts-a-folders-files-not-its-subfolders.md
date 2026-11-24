---
Title: The structural check counts a folder's files, not its subfolders
Status: done
Blocked by: none
---

## What to build

`seed.mjs check-structure` counts a folder's direct entries, files and subfolders alike (`gate/structure/structure.mjs`, `entriesAfterBranch()` and `foldersGrown()`). A subfolder is how a crowded folder splits by sub-concern, so counting it penalises the very split the limit asks for, and a new subfolder alone can push its parent past the limit.

The check counts only a folder's direct files: the merge-base listing keeps blobs only, and a folder grows only when a file lands directly in it, never because a subfolder appeared beneath it. Its findings say "holds N files", and `ARCHITECTURE.md` describes the limit as files per folder.

## Acceptance criteria

- [x] A new subfolder under a folder at its file limit raises no warning for that folder, in `structure.integration.test.mjs`.
- [x] A folder with more direct files than its limit still warns, naming the count as files.
- [x] `node --test .claude/skills/seed/scripts/gate/structure/structure.integration.test.mjs .claude/skills/seed/scripts/tracker/close/batch-ritual.integration.test.mjs` passes.

## Built

- `structuralFindings()` in `gate/structure/structure.mjs` takes `baseFiles(folder)` in place of `baseEntries(folder)`: a folder's direct files at the merge-base. A folder grows only when an added file lands directly in it, and its findings read "holds N files".
- `check-structure.mjs` lists the merge-base files with `git ls-tree -z` and keeps only `blob` records.
- `ARCHITECTURE.md` and `reference/document-architecture.md` name the limit as files per folder.
