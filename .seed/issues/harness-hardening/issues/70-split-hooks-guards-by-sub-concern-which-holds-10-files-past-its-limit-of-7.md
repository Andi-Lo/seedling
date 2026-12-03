---
Title: Split hooks/guards by sub-concern, which holds 10 files past its limit of 7
Status: done
Blocked by: none
---

## What to build

`.claude/skills/seed/scripts/hooks/guards/` holds 10 files against a limit of 7. It was already at 8 at the merge-base of the Batch that added the commit-chain guard, so the structural check reports a note, never a warning, and the Batch review suggested this Issue.

Group the folder by the tool each guard watches, as `ARCHITECTURE.md` asks ("group by sub-concern, named after the concern, never after a kind of file"):

- `guards/bash/` — `bash-file-write-guard.mjs`, `commit-chain-guard.mjs`, `unbounded-find-guard.mjs`, each with its test. Six files. `commit-chain-guard.mjs` imports the file-write guard's splitter (`parseSegments`, `commandOf`); both stay in the same folder, so the import path does not change.
- `guards/edits/` — `env-block.mjs`, `ticket-creation-guard.mjs`, each with its test. Four files.

Move files only: no behaviour change, test assertions unchanged, only import paths and doc references moving. The `registry.mjs` imports, the structural exemption list if it names the folder, and every doc that names a guard's path (`quality-gate-hooks.md`, `ARCHITECTURE.md` if it lists them) follow.

## Acceptance criteria

- [x] `hooks/guards/` holds no code file directly; `guards/bash/` and `guards/edits/` hold the ten files as listed.
- [x] `seed.mjs check-structure` reports no structural note for `hooks/guards/`.
- [x] No test assertion changed; every test file in the moved folders passes unchanged apart from its import paths.
- [x] `registry.mjs` and every doc or test that names a guard's path point at the new location, and the presence, parity and sync tests pass.

## Built

- `scripts/hooks/guards/` now holds `bash/` (`bash-file-write-guard`, `commit-chain-guard`, `unbounded-find-guard`, each with its test) and `edits/` (`env-block`, `ticket-creation-guard`, each with its test). The moves ran through `git mv`, so history follows each file.
- Only import paths changed: `env-block.mjs` and `ticket-creation-guard.mjs` reach `tracker/tracker.mjs` through `../../../`, and `registry.mjs` imports the five guards from their new folders. `commit-chain-guard.mjs` still imports the splitter from the sibling `bash-file-write-guard.mjs`. No test assertion changed.
- No doc and no structural exemption names a guard path: `quality-gate-hooks.md` and `ARCHITECTURE.md` name the guards by title, and `.seed/config.json` exempts no folder. `seed.mjs check-structure` reports no warning.
- The moved, dispatcher, presence and sync tests pass (122 of 122).
