---
Title: Every consumer bumps to a tag on its own branch and fast-forwards when safe
Status: ready-for-agent
Blocked by: none
---

## What to build

`npm run bump-consumers <tag>`, the script half of the spec: user stories 6–12 and 14–26, the Seams "The consumer bump" and "The run over the list", and every Implementation Decision except the agent's authority. Every status the spec names lands here — `merged`, `already-current`, `branch-left`, `pin-drift`, `needs-migrate` — together with the `npx` fallback, the older-branch report and the `validate` warning. The tag is a required argument in this ticket; the newest-tag default, the `origin` check and `--dry-run` belong to 02.

Cutting order: build the clean path (temporary worktree, pin rewrite, `npm run seed:sync`, commit, fast-forward) and run it once against one of the maintainer's real consumers before adding the other statuses. That run is the spec's shakiest assumption — that `npm run seed:sync` from a temporary worktree reaches the private seedling repository — and every later status rests on it. The real run needs the consumer's folder reachable from this session; the bump stays local, so the maintainer keeps or resets it.

`readme-scripts-parity.test.mjs` fails until the new npm script has its README row, so the row lands with the script.

## Acceptance criteria

- [ ] `consumers.example.json` is tracked, `consumers.json` is gitignored, and a run from a worktree reads the main checkout's list.
- [ ] A missing or empty list stops the run with a hint naming the file to copy and the folder to copy it in.
- [ ] A clean consumer ends `merged`: the default branch points at a single `Bump seedling to vX.Y.Z` commit on `seedling/vX.Y.Z` whose only `package.json` change is the `seed:sync` tag, and no temporary worktree remains.
- [ ] The pin rewrite covers `#v5.1.2`, `#5.1.0` (no `v`), and both flag orders, leaving the rest of `package.json` byte for byte.
- [ ] A consumer already on the tag ends `already-current` with no branch.
- [ ] Uncommitted changes, a moved default branch, and a major release each end `branch-left` with the reason, the default branch untouched.
- [ ] A flag naming a Host with no `VERSION` file ends `pin-drift`, left as a branch.
- [ ] A v4 consumer ends `needs-migrate` with no branch.
- [ ] A consumer with no `seed:sync` script is synced through `npx` with the flags its `VERSION` files imply.
- [ ] An older unmerged `seedling/v*` branch is named in that consumer's summary line and left alone.
- [ ] A `validate` failure in the new bundle appears as a warning and does not change the status.
- [ ] A failing consumer reports `failed` with its error, and the run continues with the next consumer.
- [ ] Nothing is pushed, in any outcome.
- [ ] The README script table lists `bump-consumers`.
- [ ] One real bump against a maintainer consumer is recorded in `## Built`: consumer, tag, status, commit.
