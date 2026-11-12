---
Title: The sync integration test finds the architecture-document rule where it lives
Status: done
Blocked by: none
---

## What to build

The `--claude --pi` test in `bin/sync.integration.test.mjs` fails on `master`. It looks for the architecture-document rule's wording in each host's generated rules file. That wording now lives in the bundle's `docs/architecture-document.md`, and the rules file carries only a pointer to it. The test checks the pointer in each rules file and the wording in each host's copy of the doc.

## Acceptance criteria

- [x] For both hosts, the test checks that the rules file links to `architecture-document.md`.
- [x] For both hosts, the test checks that the bundle's copy of `docs/architecture-document.md` holds both phrases the old pins checked.
- [x] `npm run test:scripts:integration` passes.

## Built

- `bin/sync.integration.test.mjs`: the `--claude --pi` test pairs each host's rules file with its bundle. It checks that the rules file links to `architecture-document.md`, and that the bundle's `docs/architecture-document.md` holds the two phrases the old pins checked in the rules file.
