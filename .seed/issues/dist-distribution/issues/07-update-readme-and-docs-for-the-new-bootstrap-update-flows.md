---
Title: Update README and docs for the new bootstrap/update flows
Status: ready-for-agent
Blocked by: 05,06
---

## What to build

Update `README.md` to document both ways of getting seedling: bootstrapping a fresh project via "Use this template" (now sourced from the `template` branch), and bringing seedling into an existing project via a git-URL `package.json` dependency plus `npx seedling apply`, including how later updates work (bump the pinned tag, re-run `apply`, review any files it reports as skipped). Reflect the `seedling` package name throughout. Link to [ADR 0001](../../../../docs/adr/0001-distribution-via-git-url-dependency.md) for the rationale rather than re-explaining it in the README. See [spec.md](../spec.md).

## Acceptance criteria

- [ ] README documents the "Use this template" bootstrap flow, referencing the `template` branch
- [ ] README documents the "add as a git-URL dependency + `npx seedling apply`" flow for existing projects, including how to update to a newer tag
- [ ] README explains the skip-and-report behavior in plain terms (locally-edited files aren't overwritten, and are listed for manual review)
- [ ] Every README reference to installing/depending on the package uses the `seedling` name, not `ai-starter`
- [ ] README links to ADR 0001 instead of duplicating its rationale
- [ ] `npm run format` and `npm run lint` pass

## Blocked by

- 05 — End-to-end git-URL install verification
- 06 — Template branch bootstrap unification
