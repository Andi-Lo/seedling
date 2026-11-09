---
Title: The bump-consumers skill drives the run and handles what the script leaves
Status: done
Blocked by: 01
---

## What to build

The run controls, the `/bump-consumers` project skill and the release hand-off: user stories 1–5, 13 and 27–32, the Seam "The release output", and the Implementation Decision on the agent's authority.

The skill runs the script, then gives each consumer that ended `branch-left`, `pin-drift` or `needs-migrate` its own subagent. It ends with one report: what the agent settled on its own, and each decision left for the maintainer with a recommendation. A `failed` consumer is reported, not retried.

The release prints `/bump-consumers` last in this ticket so it never names a skill that does not exist yet.

## Acceptance criteria

- [x] With no tag, the script uses the newest `vX.Y.Z` tag; a tag missing from `origin` stops the run before any consumer is touched.
- [x] `--dry-run` prints each consumer's installed version and planned action and leaves every consumer's branches, worktrees and files as they were.
- [x] `.claude/skills/bump-consumers/SKILL.md` exists and `sync` does not copy it into a consumer.
- [x] The skill rebases a `branch-left` bump onto a moved default branch and fast-forwards it when the rest is safe.
- [x] The skill runs `migrate --write` for a `needs-migrate` consumer on its bump branch, never merges it, and reports every `review` line with a recommendation.
- [x] The skill brings each conflict on a seedling-owned path to the maintainer with the consumer's overwritten edit shown, and each `pin-drift` as a keep-or-drop Host choice.
- [x] Given an empty list, the skill offers to fill `consumers.json` from a scan of the workspace folder, skipping duplicate clones of one remote.
- [x] When a consumer folder is unreachable, the skill names `additionalDirectories` in `.claude/settings.local.json` and edits no permission itself.
- [x] `npm run release` prints `/bump-consumers` under its next steps, after the `git push` line.

## Built

- `scripts/lib/bump-consumers.mjs` gains `planConsumer` (every decision readable without touching the consumer; `bumpConsumer` now starts from it), `planAll` and `formatDryRunLine` for `--dry-run`, and `resolveTag`, which reads `git ls-remote --tags --refs origin` and sorts by semver, so `v5.10.0` outranks `v5.2.0` and a tag that exists only locally is refused.
- `scripts/bump-consumers.mjs` takes `[vX.Y.Z] [--dry-run]`; tag resolution runs before the list is read, so a bad tag stops the run before any consumer is opened.
- `.claude/skills/bump-consumers/SKILL.md` — the project skill: dry run and list filling, the bump, one subagent per `branch-left`/`pin-drift`/`needs-migrate` consumer with the authority the spec gives, and one closing report. Its behaviour is agent instructions; no code exercises it. A throwaway `sync --claude --pi` into an empty repository installed only `seed` under `.claude/skills/` and `.pi/skills/`.
- `scripts/release.mjs` prints `/bump-consumers <tag>` (and the `npm run` form) after the `git push` line; `release-flow.integration.test.mjs` pins the order.
- Tests: the dry run leaves branches, HEAD, worktrees and uncommitted files as they were and names the would-be status; `resolveTag` picks the newest origin tag and refuses a local-only one.
- Placement: the skill sits beside `seed` under `.claude/skills/`, outside the bundle path `sync` copies, so it stays maintainer-only without a manifest entry; `.claude/skills/` is not a monitored directory.

## Trackbacks

- A `sync` meant for a scratch repository ran first in this worktree, writing an ignored `.pi/` folder; tracked files came out identical and the folder was removed.
