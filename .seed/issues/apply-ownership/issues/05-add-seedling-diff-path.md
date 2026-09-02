---
Title: Add seedling diff <path>
Status: ready-for-agent
Blocked by: none
---

## What to build

`seedling diff <path>` shows a consumer the difference between their copy of a shipped file and seedling's current shipped version, so they stop opening two repos side by side. Read-only: it builds dist from the installed package the same way apply does (the existing build seam, no new one), and prints a unified diff of the consumer's file against the incoming one. A path seedling doesn't ship, or one absent from the consumer's tree, is a clear one-line error rather than an empty diff.

The unified-diff printer this introduces is also what ticket 07's `--interactive` uses for its `diff` choice, so keep it a pure function over two strings with the CLI as a thin wrapper.

## Acceptance criteria

- [ ] `seedling diff <path>` for a shipped path that differs locally prints a unified diff with the consumer's file as the old side and the shipped content as the new side, exits 0, and writes nothing to disk
- [ ] For a shipped path whose local copy equals incoming, it prints that the file is current and exits 0
- [ ] For a path seedling does not ship, or one missing from the consumer's tree, it prints a one-line error naming the path and exits non-zero
- [ ] The diff rendering is a pure function with its own tests (an added line, a removed line, a changed line, identical input), and the CLI wrapper is thin
- [ ] The README's script/command documentation mentions the command alongside `npx seedling apply`
