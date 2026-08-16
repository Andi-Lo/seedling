---
Title: Template branch bootstrap unification
Status: done
Blocked by: 02
---

## What to build

A release-process script that rebuilds a `template` branch from a fresh `buildDist()` run before each tagged release, and reconfiguring GitHub's "Use this template" to clone that branch instead of seedling's own development branch. After this, "Use this template" and `npx seedling apply`'s first run agree on exactly the same starting content — one canonical manifest, not two. Seedling's own ongoing development continues unaffected on its normal branch, with its own dogfooding `CONTEXT.md`/`.seed/issues/*`/`README.md` intact. This can run in parallel with the apply-script tickets (03-05) since it only depends on `dist/` existing. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [x] Running the release script rebuilds the `template` branch's content from a fresh `dist/` build
- [x] The `template` branch contains no seedling-specific project content (no seedling's own filled `CONTEXT.md`, `.seed/issues/*`, or `README.md`) — matches the four-tier manifest exactly, same as `dist/`
- [ ] GitHub's template-repo setting points "Use this template" at the `template` branch
- [ ] Cloning via "Use this template" produces a repo indistinguishable in content from what `npx seedling apply`'s first run produces against an empty target

## Blocked by

- 02 — Build dist/ from the four-tier manifest

## Comments

The first two criteria are fully implemented and verified locally: `npm run release:template-branch`
([scripts/release-template-branch.mjs](../../../../scripts/release-template-branch.mjs)) builds a
fresh `dist/`, checks out (or creates) a local `template` branch in a scratch `git worktree`,
replaces its content with `dist/`'s content exactly, and commits — never running `git push` or
touching GitHub settings, matching the spec's "release-process action, not something the script
should automate" framing for those two steps. Verified with `git ls-tree -r --name-only template`
against `find dist -type f` (same file list) and a scratch `git worktree add --detach` checkout of
`template` diffed against `dist/` with `diff -rq` (zero differences, byte-for-byte).

The last two criteria — pointing GitHub's "Use this template" setting at the `template` branch, and
pushing the branch so that setting has something to point at — are a one-time manual action in the
real `github.com/Andi-Lo/seedling` repo settings. Per the same reasoning as issue 05 (pushing/
publishing to the real remote or changing its settings is a visible, effectively-irreversible action
outside this implementation session's scope), these are left as follow-up steps for the repo owner:
run `git push origin template`, then in GitHub Settings → General, mark the repo as a template and
point "Use this template" at the `template` branch via the branch dropdown next to that button.
