---
State: effort
---

## Problem Statement

Every seedling release reaches a consumer only when the maintainer carries it there by hand, once per project: open the checkout, raise the tag in its `seed:sync` npm script, run `npm run seed:sync`, commit. The maintainer's local checkouts hold four v5 consumers on three versions — `drafty` and `grabit` on v5.1.5, `easy-crit` on v5.1.2, `velato` on v5.0.0 — and one v4 consumer, `bike-viz`.

The manual step drifts. `velato`'s `seed:sync` names `#5.1.0`, a ref without the `v` that no tag matches, while its `.claude/skills/seed/VERSION` reads `v5.0.0` and its script's `--pi` Host is absent from `main`. Bump commits read differently in every project ("bump seedling to v5.1.0", "seedling: bump to 5.1.5", "bump: seedling v5.1.3"), so a bump is hard to find in history.

A release is a pushed annotated `vX.Y.Z` tag: `npm run release` commits the version files and tags, and the maintainer pushes. Seedling has no `.github/workflows/` and no GitHub Release objects, and every repository involved is private.

## Solution

After pushing a release tag, the maintainer runs `/bump-consumers`. A script brings every listed consumer checkout to the tag on a local branch and fast-forwards the default branch onto it when that is safe. An agent takes over only where the script stops — a v4 consumer, a moved default branch, a Host mismatch — handles what is reversible, and reports what needs a decision. Nothing is pushed: the maintainer's `git push` in each consumer stays the deliberate update step (ADR 0010).

The bump runs each consumer's own `seed:sync` script with its tag moved to the release, so the script stays the way a consumer updates itself and always names the installed version.

## User Stories

### Running a bump

1. As the maintainer, I want one command that takes a release tag, so that I bump every consumer right after `git push origin master <tag>`.
2. As the maintainer, I want the command to default to the newest `vX.Y.Z` tag when I name none, so that the common case needs no argument.
3. As the maintainer, I want the command to refuse a tag that does not exist on `origin`, so that no consumer is moved to an unpushed or mistyped ref.
4. As the maintainer, I want `npm run release` to print `/bump-consumers` under its next steps, after the `git push` line, so that I remember it.
5. As the maintainer, I want `--dry-run` to list each consumer with its installed version and the action it would take, touching nothing, so that I can check the run first.
6. As the maintainer, I want one summary line per consumer at the end — its status and, where it stopped, why — so that one run tells me where every project stands.
7. As the maintainer, I want a failure in one consumer to leave the others running, so that one broken project does not hold back the rest.
8. As the maintainer, I want to run the script without an agent through `npm run bump-consumers`, so that a routine release costs no tokens when nothing needs judgment.

### The consumer list

9. As the maintainer, I want a tracked `consumers.example.json` that shows the list's shape, so that I know how to write my own on any machine.
10. As the maintainer, I want my real list in a gitignored `consumers.json` of absolute checkout paths, so that this machine's paths never enter history.
11. As the maintainer, I want the script to read `consumers.json` from the main checkout even when it runs in a worktree, so that every seedling session sees the same list.
12. As the maintainer, I want a run with no list, or an empty one, to stop with a hint naming the file to copy and where, so that a fresh machine is one step from working.
13. As the maintainer, I want the skill to offer to fill an empty list from a scan of my workspace folder, so that I prune a list instead of typing one.

### What lands in each consumer

14. As the maintainer, I want the bump to run in a temporary worktree on a branch `seedling/vX.Y.Z` cut from the default branch, so that my working tree, its uncommitted files and other worktrees stay untouched.
15. As the maintainer, I want the bump to move only the `#<ref>` in the consumer's `seed:sync` script to the tag and then run `npm run seed:sync`, so that the script names what is installed and every bump proves the script works.
16. As the maintainer, I want a consumer with no `seed:sync` script to be synced with `npx` and the Host flags its installed `VERSION` files imply, so that a consumer without the script is served too.
17. As the maintainer, I want every bump commit titled `Bump seedling to vX.Y.Z`, so that bumps read alike across projects.
18. As the maintainer, I want the default branch fast-forwarded onto the bump when it is checked out, has no uncommitted changes and has not moved, so that a routine bump needs nothing from me but the push.
19. As the maintainer, I want the bump left as a branch when the fast-forward is not safe, with the reason, so that nothing moves under uncommitted work.
20. As the maintainer, I want a major release always left as a branch, so that a breaking change is never merged without my look.
21. As the maintainer, I want the script never to push, so that my `git push` stays the review step and everything before it is undoable with `git reset --hard origin/<branch>`.
22. As the maintainer, I want a consumer already on the tag skipped with no branch, so that re-running the command is safe.
23. As the maintainer, I want the new bundle's `seed.mjs validate` run against the consumer's issue files and a failure reported as a warning, so that I learn at bump time what the consumer's gate would block on next.
24. As the maintainer, I want a `seed:sync` script whose flags name a Host with no `VERSION` file on disk reported as `pin-drift` and left as a branch, so that a version bump never adds a Host silently.
25. As the maintainer, I want a v4 consumer reported as `needs-migrate`, so that the script never runs `migrate` on its own.
26. As the maintainer, I want an older unmerged `seedling/v*` branch in a consumer reported and left alone, so that a held-back major bump is not lost.

### The agent

27. As the maintainer, I want the agent to act only on `branch-left`, `pin-drift` and `needs-migrate`, one subagent per such consumer, so that routine bumps stay deterministic.
28. As the maintainer, I want the agent to rebase a bump branch onto a moved default branch and fast-forward it, so that committing during a run costs me nothing.
29. As the maintainer, I want the agent to run `migrate --write` for a v4 consumer on its bump branch and never merge it, bringing me every `review` line with a recommendation, so that a migration's judgment calls stay mine.
30. As the maintainer, I want a conflict on a seedling-owned path brought to me with the consumer's overwritten edit shown, so that no project edit vanishes unseen.
31. As the maintainer, I want every `pin-drift` brought to me as a choice — keep the new Host or drop the flag — with a recommendation, so that Host changes are decided once, by me.
32. As the maintainer, I want the skill to name `additionalDirectories` in seedling's `.claude/settings.local.json` when a consumer folder is unreachable, so that I grant access myself rather than the skill editing permissions.

## Seams

- **The consumer bump.** One function takes a consumer checkout and a tag and returns a status (`merged`, `already-current`, `branch-left`, `pin-drift`, `needs-migrate`), the reason where it stopped, and the sync report. It is the single seam for everything that lands in a consumer, tested at the integration tier against scratch repositories. Because the bump runs the consumer's own `npm run seed:sync`, a fixture consumer defines that script as a stub sync: the real invocation path is exercised with no network and no `npx`. Chosen over separate seams for pin rewriting, Host detection and merging because the maintainer only ever observes their combined outcome.
- **The run over the list.** Reading `consumers.json` from the main checkout, the empty-list hint, and the per-consumer summary lines. Fast tests cover list resolution and summary formatting; the loop itself only calls the consumer bump.
- **The release output.** `scripts/release.mjs` already prints its next steps; the new line is tested where release output is tested today.

The skill's procedure is agent instructions with no executable seam.

## Placement

- **Area.** Maintainer-only tooling beside `release`, `reap` and `sync-default-branch`: it never ships in the Seed bundle and never runs inside a consumer (ARCHITECTURE.md, "Maintainer-only"). The skill is a project skill of its own under `.claude/skills/`; sync copies only the `seed` skill, so it stays in seedling.
- **Interface.** `npm run bump-consumers [tag] [--dry-run]` and the `/bump-consumers` skill. Everything else is internal.
- **Conventions it follows.** Tests sit beside their subject and declare their tier by name (`*.integration.test.mjs` for anything that drives git or npm). Every npm script appears in the README script table (`readme-scripts-parity.test.mjs`). Like `release.mjs`, it never pushes and prints the manual next step.

## Implementation Decisions

- **The maintainer starts a bump; a tag push does not.** Seedling publishes releases as pushed tags with no workflow, and a CI fan-out would need a long-lived write token on every private consumer. The consumer bump is a function a later workflow could call.
- **An agent drives a script.** The script owns every deterministic step and ends each consumer on one status; the skill's agent acts only on `branch-left`, `pin-drift` and `needs-migrate`.
- **The consumer list** is a JSON array of absolute checkout paths in a gitignored `consumers.json` at the repository root, beside a tracked `consumers.example.json`. The script resolves the main checkout from `git rev-parse --git-common-dir` and reads the list there, so worktrees share it. `.seed/config.json` stays the Consumer config and gains no key.
- **Each bump works in a temporary worktree** of the consumer on branch `seedling/vX.Y.Z`, cut from the default branch read from the checkout, and removes the worktree afterwards.
- **The installed version and Hosts come from the bundle's `VERSION` files**: `.claude/skills/seed/VERSION` means `--claude`, `.pi/skills/seed/VERSION` means `--pi`. A consumer with a seedling dependency in `package.json` and no `VERSION` file is v4.
- **`seed:sync` stays the consumer's update command.** The bump rewrites only the `#<ref>` after `github:Andi-Lo/seedling` and leaves the flags and the rest of `package.json` byte for byte, then runs `npm run seed:sync`. A flag naming a Host with no `VERSION` file is `pin-drift`. Without the script, the bump runs `npx -y github:Andi-Lo/seedling#<tag> sync` with the flags the `VERSION` files imply.
- **The fast-forward is safe** when the default branch is checked out in the consumer's main working tree with no uncommitted changes and still points at the bump's base, and the release is not a major bump over the installed version. Otherwise the status is `branch-left` with the reason.
- **The bump commit is plain**: `Bump seedling to vX.Y.Z`, no `seed.mjs close`, no `Ticket:` trailer.
- **The one check is `validate`**, run with the new bundle against the consumer's issue files and reported as a warning. `check-bundle` and `validate-memory` add nothing on a bump, and a bump touches no consumer code, so the consumer's test suite does not run.
- **The agent's authority** ends at reversible local history: it rebases bump branches and runs `migrate --write` on them, and brings to the maintainer every `review` line, every conflict on a seedling-owned path, and every Host choice.

## Testing Decisions

A good test drives the consumer bump against a scratch consumer repository and asserts what the maintainer sees: the status and reason, the commit on `seedling/vX.Y.Z`, the rewritten `seed:sync` line, and where the default branch points. One case per status: a clean fast-forward; already current; `branch-left` for uncommitted changes, a moved default branch and a major release; `pin-drift`; `needs-migrate`; the `npx` fallback with no `seed:sync` script. Pin rewriting is covered for `#v5.1.2`, `#5.1.0` (no `v`), and both flag orders. Fast tests cover main-checkout resolution of `consumers.json`, the empty-list hint, and the summary lines. Prior art: `scripts/lib/sync-default-branch.integration.test.mjs` and `scripts/lib/reap.integration.test.mjs` for scratch-repository tests, and `bin/sync.integration.test.mjs` for sync's report.

## Out of Scope

- Pushing, opening pull requests, or any GitHub API call.
- A workflow triggered by a tag push.
- Shipping anything to consumers: no new bundle file, config key, or change to what `sync` writes.
- Running a consumer's own tests or gate steps.
- Merging a v4 migration or deciding a `review` line.
- Editing the maintainer's Claude permissions.
- `check-bundle` running in consumers' gates, which predates this feature and is tracked separately.

## Further Notes

The shakiest assumption is that `npm run seed:sync` from a temporary worktree resolves the private seedling repository with the same credentials as the maintainer's interactive runs; `drafty` code-quality/08 records Windows' credential manager hiding token problems. The first ticket should prove one real bump end to end before the loop and the skill grow around it.

`seed:sync` is a convention of the maintainer's consumers, not seedling's: `sync` never writes `package.json` (ADR 0010). The bump editing it is the maintainer committing in their own project, not `sync` widening what it owns.
