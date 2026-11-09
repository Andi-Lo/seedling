---
name: bump-consumers
description: 'Maintainer-only: bring every consumer checkout listed in consumers.json to a seedling release tag after `npm run release` and `git push`. Runs `npm run bump-consumers`, then settles or reports each consumer the script left on a branch. Never pushes.'
argument-hint: '[vX.Y.Z]'
---

# /bump-consumers

Brings the maintainer's consumer checkouts to a seedling release. The script does every routine bump; this skill handles what it leaves. The spec is `.seed/issues/consumer-bump/spec.md`.

Nothing here pushes, opens a pull request, or edits Claude permissions. Everything the skill does on its own stays local history the maintainer can undo with `git reset --hard origin/<branch>`.

## 1. Check the list

Run `npm run bump-consumers -- --dry-run` with the tag, if one was given.

- **The list is missing or empty** (the script prints `No consumers listed`): offer to fill it. List the folders beside the seedling checkout that hold `.claude/skills/seed/VERSION`, `.pi/skills/seed/VERSION`, or a `seedling` dependency in `package.json`, and keep one checkout per `origin` URL (`git remote get-url origin`), skipping later clones of the same remote. Show the list; on the maintainer's yes, write it as a JSON array of absolute paths to `consumers.json` in the main seedling checkout the hint names, then run the dry run again.
- **A consumer reports `failed`** because its folder is unreachable from this session: name the folder and tell the maintainer to add it to `additionalDirectories` in seedling's `.claude/settings.local.json`. Do not edit that file.

Show the dry run's lines and continue.

## 2. Run the bump

Run `npm run bump-consumers` with the same tag. Each consumer ends on one line with its status:

| Status            | Next                                    |
| ----------------- | --------------------------------------- |
| `merged`          | Done; the maintainer pushes.            |
| `already-current` | Done.                                   |
| `failed`          | Report the error; do not retry.         |
| `branch-left`     | Step 3, one subagent for this consumer. |
| `pin-drift`       | Step 3, one subagent for this consumer. |
| `needs-migrate`   | Step 3, one subagent for this consumer. |

## 3. Settle what the script left

Give each consumer from the table's last three rows its own subagent, run in parallel. Brief each with the consumer's path, its summary line, the tag, and the rules below. Without subagents, work the consumers in sequence.

**`branch-left`**, by reason:

- **The default branch moved during the bump:** rebase `seedling/<tag>` onto the default branch. A clean rebase is fast-forwarded with `git merge --ff-only seedling/<tag>` in the consumer's main checkout when that checkout has no uncommitted changes; otherwise leave the rebased branch and report it.
- **A rebase conflict on a path seedling writes** (the bundle, `.claude/rules/seedling.md`, `.claude/settings.json`, the pi extension): abort the rebase and report the path with the consumer's edit shown (`git diff <bump-base> <default-branch> -- <path>`), because resolving it keeps the bundle's version and discards that edit.
- **Uncommitted changes, the default branch not checked out, or an existing `seedling/<tag>` branch:** report it; the maintainer merges once the checkout is ready.
- **A major release:** report it with the tag's message (`git tag -l --format='%(contents)' <tag>` in seedling); never merge it.

**`pin-drift`**: the consumer's `seed:sync` names a Host that had no installed bundle, so the bump branch adds that Host. Report the choice — keep the new Host and merge the branch, or drop the flag from `seed:sync` and re-run the bump — with a recommendation: drop the flag unless the consumer's own docs or config use that Host.

**`needs-migrate`**: the consumer runs seedling v4. Create `seedling/<tag>` from the default branch, run `npx -y github:Andi-Lo/seedling#<tag> migrate --write` there, and commit `Migrate seedling to <tag>`. Never merge it. Report every `review` line migrate printed, each with a recommendation.

## 4. Report

End with one report:

- **Merged** — each consumer to push, with `git -C <path> push`.
- **Settled by the agent** — each rebase and fast-forward, and each migration branch created.
- **Decisions for the maintainer** — each remaining consumer with the question, the options, and a recommendation.
- **Warnings** — each `validate` warning and each held-back `seedling/v*` branch from the summary lines.
