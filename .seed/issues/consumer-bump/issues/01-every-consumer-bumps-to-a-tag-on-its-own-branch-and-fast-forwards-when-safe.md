---
Title: Every consumer bumps to a tag on its own branch and fast-forwards when safe
Status: done
Blocked by: none
---

## What to build

`npm run bump-consumers <tag>`, the script half of the spec: user stories 6–12 and 14–26, the Seams "The consumer bump" and "The run over the list", and every Implementation Decision except the agent's authority. Every status the spec names lands here — `merged`, `already-current`, `branch-left`, `pin-drift`, `needs-migrate` — together with the `npx` fallback, the older-branch report and the `validate` warning. The tag is a required argument in this ticket; the newest-tag default, the `origin` check and `--dry-run` belong to 02.

Cutting order: build the clean path (temporary worktree, pin rewrite, `npm run seed:sync`, commit, fast-forward) and run it once against one of the maintainer's real consumers before adding the other statuses. That run is the spec's shakiest assumption — that `npm run seed:sync` from a temporary worktree reaches the private seedling repository — and every later status rests on it. The real run needs the consumer's folder reachable from this session; the bump stays local, so the maintainer keeps or resets it.

`readme-scripts-parity.test.mjs` fails until the new npm script has its README row, so the row lands with the script.

## Acceptance criteria

- [x] `consumers.example.json` is tracked, `consumers.json` is gitignored, and a run from a worktree reads the main checkout's list.
- [x] A missing or empty list stops the run with a hint naming the file to copy and the folder to copy it in.
- [x] A clean consumer ends `merged`: the default branch points at a single `Bump seedling to vX.Y.Z` commit on `seedling/vX.Y.Z` whose only `package.json` change is the `seed:sync` tag, and no temporary worktree remains.
- [x] The pin rewrite covers `#v5.1.2`, `#5.1.0` (no `v`), and both flag orders, leaving the rest of `package.json` byte for byte.
- [x] A consumer already on the tag ends `already-current` with no branch.
- [x] Uncommitted changes, a moved default branch, and a major release each end `branch-left` with the reason, the default branch untouched.
- [x] A flag naming a Host with no `VERSION` file ends `pin-drift`, left as a branch.
- [x] A v4 consumer ends `needs-migrate` with no branch.
- [x] A consumer with no `seed:sync` script is synced through `npx` with the flags its `VERSION` files imply.
- [x] An older unmerged `seedling/v*` branch is named in that consumer's summary line and left alone.
- [x] A `validate` failure in the new bundle appears as a warning and does not change the status.
- [x] A failing consumer reports `failed` with its error, and the run continues with the next consumer.
- [x] Nothing is pushed, in any outcome.
- [x] The README script table lists `bump-consumers`.
- [x] One real bump against a maintainer consumer is recorded in `## Built`: consumer, tag, status, commit.

## Built

- `scripts/lib/bump-consumers.mjs` — the consumer bump. `bumpConsumer({ checkout, tag, fallbackSync })` is the one seam for everything that lands in a consumer; `bumpAll` loops it with per-consumer failure isolation; `readConsumerList` resolves the main checkout from `git rev-parse --git-common-dir`; `rewriteSeedSyncPin`, `countReport` and `formatSummaryLine` are pure. Reuses `git`, `defaultBranch` and `listWorktrees` from `reap.mjs` and `parseVersionTag` and `isWorkingTreeClean` from `release.mjs`. Joins the v4 `scripts/lib/` home per ARCHITECTURE.md's transition note.
- `scripts/bump-consumers.mjs` — the CLI behind `npm run bump-consumers -- <tag>`: prints one summary line per consumer and the manual `git push` step, exits 1 when a consumer failed or the list is empty.
- Status set: `merged`, `already-current`, `branch-left`, `pin-drift`, `needs-migrate`, plus `failed` from `bumpAll`. An existing `seedling/<tag>` branch also ends `branch-left`, so a re-run never overwrites a held-back bump.
- The installed version and Hosts are read with `git show <default-branch>:<VERSION file>`, so `already-current` and `needs-migrate` decide before any worktree or branch exists.
- The `npx` fallback is `fallbackSync`'s default; tests pass a stub, so the README command string itself is exercised only by a consumer without `seed:sync`.
- `scripts/lib/bump-consumers.test.mjs` (fast) covers pin rewriting, report counting and the summary line; `scripts/lib/bump-consumers.integration.test.mjs` drives scratch consumers whose `seed:sync` runs a fake sync script, one case per status, plus the worktree list lookup and the empty-list hint.
- `consumers.example.json` at the root, `/consumers.json` in `.gitignore`, the four files in `dist-manifest.mjs`'s `exclude` tier, the `bump-consumers` npm script and its README row.
- Real bump on a scratch clone of `easy-crit` reset to before its own v5.2.0 bump: `merged`, 64 wrote, 1 created, and the tree is identical to the maintainer's manual bump `bb13ea6` — `npm run seed:sync` reaches the private repository from a temporary worktree.
- Real bump on `I:\workspace\easy-crit`, tag v5.2.1: `merged`, 20 wrote, 1 created, commit `dc5cd8b Bump seedling to v5.2.1`, local only.
- Lesson b431008e applied: the four new `scripts/` files got their `exclude` entries in the same step, and `manifest-coverage.test.mjs` passed with them tracked through `git add -N`.

## Trackbacks

- The first real run reported `branch-left` with "main is not checked out": `listWorktrees` returns the short branch name and the check compared it with `refs/heads/main`.
- The real run on `I:\workspace\easy-crit` fast-forwarded its `main`, as designed, while the maintainer expected the test to stay on a branch.
