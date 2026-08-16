---
Title: Template branch bootstrap unification
Status: done
Blocked by: 02
---

## What to build

A release-process script that rebuilds a `template` branch from a fresh `buildDist()` run before each tagged release, and reconfiguring GitHub's "Use this template" to clone that branch instead of seedling's own development branch. After this, "Use this template" and `npx seedling apply`'s first run agree on exactly the same starting content — one canonical manifest, not two. Seedling's own ongoing development continues unaffected on its normal branch, with its own dogfooding `CONTEXT.md`/`.seed/issues/*`/`README.md` intact. This can run in parallel with the apply-script tickets (03-05) since it only depends on `dist/` existing. See [spec.md](../spec.md) and [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md).

## Acceptance criteria

- [ ] Running the release script rebuilds the `template` branch's content from a fresh `dist/` build
- [ ] The `template` branch contains no seedling-specific project content (no seedling's own filled `CONTEXT.md`, `.seed/issues/*`, or `README.md`) — matches the four-tier manifest exactly, same as `dist/`
- [ ] GitHub's template-repo setting points "Use this template" at the `template` branch
- [ ] Cloning via "Use this template" produces a repo indistinguishable in content from what `npx seedling apply`'s first run produces against an empty target

## Blocked by

- 02 — Build dist/ from the four-tier manifest
