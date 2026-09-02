---
Title: Tests leave the copy tier and test:scripts runs the suite from the installed package
Status: ready-for-agent
Blocked by: 01
---

## What to build

A quarter of the shipped surface today is test files — 29 of the roughly 120 hand-listed copy entries — each a merge surface with no consumer-side value once the file it tests is seedling-owned. They stop shipping, and the consumer still runs them.

- Every `*.test.mjs` leaves the copy tier. A build-level check fails if one ever reaches it again, so the policy holds without a reviewer remembering it.
- The consumer-facing `test:scripts` script merged into a consumer's `package.json` runs seedling's harness suite from the installed package's own tree rather than from files in the consumer's tree, so a platform-specific harness bug (the macOS `.DS_Store` case, a Windows path case) still surfaces on the consumer's machine before it surfaces in a hook. Which tests that suite includes is a stated list: the hook, tracker, UI, and consumer-script tests; not the distribution-machinery tests or the checks that only assert seedling's own repo is self-consistent.
- The modules that ship today only to satisfy a test's import chain go wherever the file they serve goes.
- The Stop-gate default steps keep naming `npm run test:scripts`, so a consumer's gate keeps exercising the harness with no change to their steps file.

Existing consumers keep their already-shipped test files until they delete them; this ticket stops shipping new ones and updates the script. Whether apply should prune files it previously wrote is a question this feature's spec leaves open, and it stays open here.

## Acceptance criteria

- [ ] A real build ships no file matching `*.test.mjs`, and a test over the real manifest fails with the path named if one is added to the copy tier
- [ ] The `test:scripts` command in the shipped `package.json` fragment runs the suite from the installed package, and a test asserts the command it ships resolves against the package's own tree rather than the consumer's
- [ ] The consumer suite is an explicit list or glob-minus-exclusions with a comment stating the inclusion rule, and a test asserts every hook and tracker test file is in it
- [ ] Running the consumer suite from a directory that is not seedling's checkout (a temp dir with the package copied in, no `.git`) passes
- [ ] Seedling's own `npm run test:scripts` still runs the full suite, and the README's script table row for it is still accurate
