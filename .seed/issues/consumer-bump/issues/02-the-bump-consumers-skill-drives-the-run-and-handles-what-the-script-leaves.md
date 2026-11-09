---
Title: The bump-consumers skill drives the run and handles what the script leaves
Status: ready-for-agent
Blocked by: 01
---

## What to build

The run controls, the `/bump-consumers` project skill and the release hand-off: user stories 1–5, 13 and 27–32, the Seam "The release output", and the Implementation Decision on the agent's authority.

The skill runs the script, then gives each consumer that ended `branch-left`, `pin-drift` or `needs-migrate` its own subagent. It ends with one report: what the agent settled on its own, and each decision left for the maintainer with a recommendation. A `failed` consumer is reported, not retried.

The release prints `/bump-consumers` last in this ticket so it never names a skill that does not exist yet.

## Acceptance criteria

- [ ] With no tag, the script uses the newest `vX.Y.Z` tag; a tag missing from `origin` stops the run before any consumer is touched.
- [ ] `--dry-run` prints each consumer's installed version and planned action and leaves every consumer's branches, worktrees and files as they were.
- [ ] `.claude/skills/bump-consumers/SKILL.md` exists and `sync` does not copy it into a consumer.
- [ ] The skill rebases a `branch-left` bump onto a moved default branch and fast-forwards it when the rest is safe.
- [ ] The skill runs `migrate --write` for a `needs-migrate` consumer on its bump branch, never merges it, and reports every `review` line with a recommendation.
- [ ] The skill brings each conflict on a seedling-owned path to the maintainer with the consumer's overwritten edit shown, and each `pin-drift` as a keep-or-drop Host choice.
- [ ] Given an empty list, the skill offers to fill `consumers.json` from a scan of the workspace folder, skipping duplicate clones of one remote.
- [ ] When a consumer folder is unreachable, the skill names `additionalDirectories` in `.claude/settings.local.json` and edits no permission itself.
- [ ] `npm run release` prints `/bump-consumers` under its next steps, after the `git push` line.
