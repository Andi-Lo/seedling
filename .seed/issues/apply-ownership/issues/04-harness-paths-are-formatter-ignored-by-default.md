---
Title: Harness paths are formatter-ignored by default
Status: ready-for-agent
Blocked by: 01
---

## What to build

A consumer's formatter can never turn a harness file into a phantom local edit. Today that is a latent trap rather than a live one — velato's Prettier config happens to be identical to seedling's — but a consumer whose config differs would have every harness file rewritten on the next `npm run format`, and from then on every apply reports them as edited.

Three pieces close it:

- The shipped `.prettierignore` (merge-class, so existing consumers receive the new lines through the ordinary three-way merge) excludes every harness-class path.
- The shipped lint config default (config-class, so new consumers get it and existing ones see `default-changed` from ticket 03) excludes the same paths from lint autofix.
- The formatting hook consults the ignore file before touching a path, so an agent editing a harness file mid-session — say, to read a stack trace — doesn't reintroduce the drift that the ignore file just prevented.

A build-level check derives the harness-class path set from the manifest (ticket 01's seam) and fails when the shipped `.prettierignore` leaves one uncovered, so the two can't drift apart as the manifest grows.

## Acceptance criteria

- [ ] A real build ships a `.prettierignore` under which Prettier reports every harness-class path as ignored, asserted with Prettier's own file-info API over the manifest's harness set
- [ ] A real build ships a lint config under which ESLint reports every harness-class `.mjs`/`.js` path as ignored
- [ ] The formatting hook, handed a harness-class path, leaves the file's bytes unchanged even when its content is unformatted
- [ ] Adding a harness-class path to the manifest that the shipped `.prettierignore` does not cover fails the build with a message naming the path
- [ ] Seedling's own checkout still formats and lints its harness files (the ignore rules are what ships, not what this repo applies to itself), and `npm run format:check` passes
